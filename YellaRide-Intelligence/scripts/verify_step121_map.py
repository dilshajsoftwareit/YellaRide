"""Windows browser smoke check. Run separately from pytest against live roads."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Event, Thread
import time

from fastapi.responses import HTMLResponse
import uvicorn

from app.main import app
from app.route_optimization.visualization_router import VISUALIZATION_PATH

done = Event()
results = []
check = """
<script type="module">
try {
    const cards = () => Array.from(document.querySelectorAll(".route-card"));
    await optimizeRoute();
    const count = cards().length;
    const points = () => routeLayer.getLayers().map(l => l.getLayers()[0].getLatLngs().length);
    if (count < 2 || points().some(n => n < 3)) throw Error("Need two road paths");
    const first = active.dataset.routeId;
    cards()[1].click();
    if (first === active.dataset.routeId || !cards()[1].classList.contains("selected")
        || !cards()[0].textContent.includes("Recommended") || points().length !== count)
        throw Error("Card selection failed");
    routeLayer.getLayers()[0].fire("click");
    if (active.dataset.routeId !== first) throw Error("Path selection failed");
    const sizes = points();
    cards()[1].click();
    document.getElementById("alternatives").value = "1";
    await optimizeRoute();
    if (cards().length !== 1 || points().length !== 1 || markerLayer.getLayers().length !== 2
        || !cards()[0].classList.contains("selected")) throw Error("Reset failed");
    await fetch("/__result", {method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({passed:true,points:sizes})});
} catch (error) {
    await fetch("/__result", {method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({passed:false,error:String(error),status:document.getElementById("status").textContent})});
}
</script>
"""


def main():
    @app.get("/__check")
    def page():
        return HTMLResponse(VISUALIZATION_PATH.read_text(encoding="utf8").replace("</body>", check + "</body>"))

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
