const assert = require('node:assert/strict');
const fs=require('node:fs');
const {stripTypeScriptTypes}=require('node:module');
const path=require('node:path');
const src=path.resolve('src');
// Only for standalone tests: strip TS and wire imports to controlled test doubles.
function load(file, deps) {
  let s=fs.readFileSync(path.join(src,file),'utf8');
  s=s.replace(/^import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"];\s*/gm,(_,names,id)=>{
    if(names.startsWith('{')) return 'const '+names.replace('* as ','')+' = deps['+JSON.stringify(id)+'] || {};\n';
    return 'const '+names.replace('* as ','')+' = deps['+JSON.stringify(id)+'];\n';
  });
  const names=[];
  s=s.replace(/^export\s+(?=(?:async\s+)?(?:class|function|const)\s+(\w+))/gm,(_,n)=>(names.push(n),''));
  s=stripTypeScriptTypes(s,{mode:'transform'});
  return new Function('deps',s+'\nreturn {'+names.join(',')+'};')(deps);
}
(async()=>{
 let raw=null;
 const storage={getItem:async()=>raw,setItem:async(k,v)=>{raw=v},deleteItem:async()=>{raw=null}};
 const {HttpClient}=load('services/api/httpClient.ts',{'../storage/secureStorage':{secureStorage:storage}});
 const http=new HttpClient('https://example.invalid');
 let calls=0; global.fetch=async()=>{calls++;throw Error('lost response')};
 await assert.rejects(http.request('/payment',{method:'POST',body:{amount:1}}));assert.equal(calls,1);
 console.log('PASS mutation is never automatically replayed on network failure');
 calls=0;global.fetch=async()=>++calls===1?new Response('',{status:503}):Response.json({ok:true});
 assert.deepEqual(await http.request('/read'),{ok:true});assert.equal(calls,2);
 console.log('PASS read retries transient server failure');
 raw=JSON.stringify({accessToken:'old',refreshToken:'r',expiresAt:1});calls=0;
 global.fetch=async(url,opts)=>{calls++;if(url.endsWith('/refresh')) return Response.json({accessToken:'new',refreshToken:'r2',expiresAt:2});return opts.headers.Authorization==='Bearer new'?Response.json({ok:true}):new Response('',{status:401});};
 assert.deepEqual(await http.request('/write',{method:'POST'}),{ok:true});assert.equal(calls,3);
 console.log('PASS authenticated write gets one explicit 401 refresh retry');
 raw=null;global.fetch=async()=>new Response('',{status:401});await assert.rejects(http.request('/auth'));raw=JSON.stringify({accessToken:'old',refreshToken:'r',expiresAt:1});
 global.fetch=async(url,opts)=>url.endsWith('/refresh')?Response.json({accessToken:'new',refreshToken:'r2',expiresAt:2}):opts.headers.Authorization==='Bearer new'?Response.json({ok:true}):new Response('',{status:401});
 assert.deepEqual(await http.request('/auth'),{ok:true});
 console.log('PASS missing refresh token does not permanently poison future refresh');
 let state, sent=[], fail=true, n=0;
 const apiService={driver:{setOnlineStatus:async()=>{if(fail)throw Error('offline');sent.push('offline');}},notifications:{markAsRead:async id=>{sent.push(id);state.enqueueAction({type:'RATE_RIDER',payload:{rideId:'new',rating:5}})}},rides:{rateRider:async(...args)=>{sent.push(args)}}};
 const {createSettingsSlice}=load('store/settingsSlice.ts',{'../i18n':{changeAppLanguage:async()=>{}},'../services/api':{apiService},'../utils/id':{createUniqueId:()=>String(++n)}});
 const set=update=>{state={...state,...(typeof update==='function'?update(state):update)}};
 state={...createSettingsSlice(set,()=>state),isAuthenticated:true,driver:{id:'driver-1'}};
 state.enqueueAction({type:'GO_OFFLINE',payload:{}});
 state.enqueueAction({type:'MARK_NOTIFICATION_READ',payload:{id:'read1'}});
 await state.flushQueuedActions();assert.equal(state.queuedActions.length,2);
 console.log('PASS failed offline actions remain queued');
 fail=false;await Promise.all([state.flushQueuedActions(),state.flushQueuedActions()]);assert.deepEqual(sent,['offline','read1']);assert.equal(state.queuedActions.length,1);
 console.log('PASS concurrent flush does not duplicate or discard newly enqueued work');
 await state.flushQueuedActions();assert.deepEqual(sent[2],['new',5,[],undefined,false]);
 console.log('PASS pending feedback is sent on subsequent flush');
 // Fake sockets emit late events after replacement.
 const sockets=[];
 global.WebSocket=class { static OPEN=1; constructor(url){this.url=url;sockets.push(this)} close(){} send(){} };
 const {socketClient}=load('services/socket/socketClient.ts',{});
 const received=[]; socketClient.on('ride.request',r=>received.push(r));
 socketClient.connect('wss://example.invalid/ws?mode=driver','old');
 assert.match(sockets[0].url,/&token=old$/);
 socketClient.connect('wss://example.invalid/ws','new');
 sockets[0].onmessage({data:JSON.stringify({event:'ride.request',payload:'stale'})});
 sockets[0].onclose();
 sockets[1].onmessage({data:JSON.stringify({event:'ride.request',payload:'current'})});
 assert.deepEqual(received,['current']);socketClient.disconnect();
 console.log('PASS stale socket messages and close callbacks ignored');
 // Invoke actual trip slice with a controllable acceptance API.
 let tripState;let accepts=0;let resolveAccept;
 const ride={id:'r1',etaMinutes:4,distanceKm:3};
 const adapter={mode:'mock',rides:{acceptRide:async()=>{accepts++;return new Promise(resolve=>{resolveAccept=resolve})},declineRide:async()=>{throw Error('network')}}};
 const {createTripSlice}=load('store/tripSlice.ts',{
 '../config/policy':{isDemoMode:()=>true},'../mocks/defaults':{defaultStreakState:{history:[]},defaultCoinState:{ledger:[]}},
 '../services/api':{apiService:adapter},'../utils/goOnlineAvailability':{evaluateDriverOnlineAvailability:()=>({canReceiveRides:true})},
 '../utils/scheduledRideStateMachine':{wouldOnDemandRideOverlapScheduled:()=>({blocked:false})},
 '../utils/rideStateMachine':{canAcceptNewIncomingRequest:()=>true,acceptRequestIntoSlots:(_,r)=>({slots:{activeRide:r},targetSlot:'active'})},
 './walletPrototypeStore':{useWalletPrototypeStore:{getState:()=>({getSummary:()=>({walletState:{mode:'OK'}}),balances:{duesPaise:0},config:{duesHardLimitPaise:100}})}}
 });
 const tripSet=update=>{tripState={...tripState,...(typeof update==='function'?update(tripState):update)}};
 tripState={...createTripSlice(tripSet,()=>tripState),isAuthenticated:true,driver:{id:'d1',isOnline:true,kycStatus:'APPROVED',trainingCompleted:true,acceptanceRate:100},gpsEnabled:true,scheduledRides:[],showToast:()=>{}};
 assert.equal(await tripState.acceptIncomingRide('missing'),null);
 tripState.incomingRequests=[{ride,expiresAt:Date.now()-1}];tripState.incomingRide=ride;
 assert.equal(await tripState.acceptIncomingRide('r1'),null);assert.equal(accepts,0);
 console.log('PASS missing and expired offers cannot reach acceptance API');
 await tripState.declineIncomingRide(true,'r1');assert.equal(tripState.incomingRequests.length,0);
 console.log('PASS expired offer dismissed despite network failure');
 tripState.incomingRequests=[{ride,expiresAt:Date.now()+10000}];tripState.incomingRide=ride;
 const accepting=tripState.acceptIncomingRide('r1');assert.equal(await tripState.acceptIncomingRide('r1'),null);assert.equal(accepts,1);
 await tripState.declineIncomingRide(true,'r1');assert.equal(tripState.incomingRequests.length,1);resolveAccept(ride);assert.equal(await accepting,ride);
 console.log('PASS duplicate accept and concurrent auto-decline blocked');
})().catch(e=>{console.error(e);process.exitCode=1});
