"""Windows browser smoke check. Run separately from pytest using isolated synthetic roads."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Event, Thread
import time

from fastapi.responses import HTMLResponse
import uvicorn

from app.main import app
from app.pickup_optimization.api_router import PAGE
from app.pickup_optimization.dependencies import install_pickup
from app.pickup_optimization.config import PickupOptimizationConfig

done = Event()
results = []
check = """
<script>
window.addEventListener("load", async () => {
    const el=id=>document.getElementById(id);
    async function waitFor(test){
        for(let n=0;n<160;n++){
            if(test()) return;
            await new Promise(ok=>setTimeout(ok,100));
        }
        throw Error("Timed out");
    }
    let result;
    try{
        await waitFor(()=>!el("mode").options[1].disabled);
        el("mode").value="demo";
        el("mode").dispatchEvent(new Event("change"));
        el("run").click();
        await waitFor(()=>el("choices").children.length===5);
        const paths=document.querySelectorAll("#map .leaflet-overlay-pane path");
        if(paths.length<12 || !el("heading").textContent.includes("Proposal"))
            throw Error("Missing routes or markers");
        el("choices").children[2].click();
        if(!el("heading").textContent.includes("restricted")) throw Error("Selection failed");
        el("allow").click();
        el("run").click();
        await waitFor(()=>!el("run").disabled && el("choices").children.length===1);
        if(!el("heading").textContent.includes("Original")) throw Error("Retention failed");
        el("reset").click();
        if(el("choices").children.length || document.querySelector("#map .leaflet-overlay-pane path"))
            throw Error("Reset failed");
        result={passed:true, rendered_shapes:paths.length};
    }catch(error){result={passed:false,error:String(error),status:el("status").textContent};}
    await fetch("/__result",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(result)});
});
</script>
"""


def main():
    install_pickup(app, PickupOptimizationConfig(demo_enabled=True))
    offline = os.getenv("PICKUP_TEST_OFFLINE") == "1"

    @app.get("/__check")
    def page():
        html = PAGE.read_text(encoding="utf8")
        test = check
        if offline:
            html = "\n".join(row for row in html.splitlines() if "unpkg.com" not in row)
            test = test.replace("#map .leaflet-overlay-pane path", "#map svg > *")
        return HTMLResponse(html.replace("</body>", test + "</body>"))

    @app.post("/__result")
    def result(body: dict):
        results.append(body)
        done.set()

    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=0, log_level="warning"))
    thread = Thread(target=server.run, daemon=True)
    thread.start()
    for _ in range(100):
        if server.started:
            break
        time.sleep(.1)
    port = server.servers[0].sockets[0].getsockname()[1]
    chrome = Path(os.environ["ProgramFiles"]) / "Google/Chrome/Application/chrome.exe"
    with TemporaryDirectory(dir=".pytest_cache", ignore_cleanup_errors=True) as profile:
        process = subprocess.Popen([
            str(chrome), "--headless=new", "--no-first-run", "--disable-background-networking",
            "--user-data-dir=" + str(Path(profile).resolve()), f"http://127.0.0.1:{port}/__check",
        ], stderr=subprocess.DEVNULL)
        try:
            if not done.wait(80):
                raise TimeoutError("Browser check timed out")
            print(results[0])
            assert results[0]["passed"]
        finally:
            process.terminate()
            process.wait(timeout=10)
            server.should_exit = True
            thread.join(5)


if __name__ == "__main__":
    main()
