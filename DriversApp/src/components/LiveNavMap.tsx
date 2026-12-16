import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';

import { isDemoMode } from '../config/policy';
import { useTheme } from '../hooks/useTheme';
import { MAX_FONT_SCALE_DENSE } from '../theme';
import { Icon } from './Icon';

// react-native-webview's class typings clash with some @types/react versions, so
// the component is re-typed with just the props this file uses.
interface WebViewHandle {
  injectJavaScript(script: string): void;
}
interface MapWebViewProps {
  originWhitelist: string[];
  source: { html: string; baseUrl: string };
  onMessage: (e: WebViewMessageEvent) => void;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  scrollEnabled?: boolean;
  bounces?: boolean;
  overScrollMode?: 'always' | 'content' | 'never';
  style?: StyleProp<ViewStyle>;
}
const MapWebView = WebView as unknown as React.ForwardRefExoticComponent<
  MapWebViewProps & React.RefAttributes<WebViewHandle>
>;

export type VehicleKind = 'car' | 'bike' | 'auto';

/** Maps the driver's registered vehicle type string to a map icon. */
export function vehicleKindFromType(type?: string | null): VehicleKind {
  const v = String(type ?? '').toLowerCase();
  if (/bike|motor|scoot|two/.test(v)) return 'bike';
  if (/auto|rickshaw|three|tuk/.test(v)) return 'auto';
  return 'car';
}

export interface LiveCoords {
  latitude: number;
  longitude: number;
  heading?: number | null;
}

export interface RouteInfo {
  distanceM: number;
  durationS: number;
}

export interface MapMarker {
  latitude: number;
  longitude: number;
  color?: string;
}

export interface MapHotspot {
  latitude: number;
  longitude: number;
  label: string;
}

interface LiveNavMapProps {
  driverCoords: LiveCoords | null | undefined;
  /** Where the route goes. Leave out to show just the vehicle (no route). */
  destination?: { latitude: number; longitude: number } | null;
  /** Extra coloured pins, for example pickup and drop. */
  markers?: MapMarker[];
  /** Demand hotspots drawn as small labelled chips. */
  hotspots?: MapHotspot[];
  /** Map zoom level (higher is closer). */
  zoom?: number;
  /** When false the map is a still preview that lets the page scroll over it. */
  interactive?: boolean;
  topLeftOverlay?: React.ReactNode;
  topRightOverlay?: React.ReactNode;
  vehicleKind?: VehicleKind;
  height?: number;
  style?: StyleProp<ViewStyle>;
  /** Increase to follow the driver again (re-centre). */
  recenterSignal?: number;
  /** Increase to zoom out and show the whole route. */
  overviewSignal?: number;
  showBanner?: boolean;
  onRouteInfo?: (info: RouteInfo) => void;
  leftStackOverlay?: React.ReactNode;
}

const FALLBACK = { latitude: 17.6868, longitude: 83.2185 };

function buildHtml(
  kind: VehicleKind,
  routeColor: string,
  zoom: number,
  interactive: boolean,
): string {
  return `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css">
<style>
html,body,#map{margin:0;height:100%;width:100%;background:#e8eef5}
.veh{position:relative;width:56px;height:56px}
.halo{position:absolute;left:5px;top:5px;width:46px;height:46px;border-radius:50%;background:${routeColor};opacity:.25;animation:p 1.8s ease-out infinite}
.ring{position:absolute;left:8px;top:8px;width:40px;height:40px;border-radius:50%;border:2px solid rgba(255,255,255,.9);box-shadow:0 0 0 2px ${routeColor}55,0 3px 8px rgba(0,0,0,.25);background:rgba(255,255,255,.35)}
.shadow{position:absolute;left:15px;top:14px;width:26px;height:36px;border-radius:13px;background:rgba(0,0,0,.35);filter:blur(4px);transform:translate(2px,3px)}
.hot{background:rgba(255,255,255,.96);border:2px solid ${routeColor};color:#104BB5;border-radius:999px;padding:2px 9px;font:700 12px sans-serif;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.2);text-align:center}
@keyframes p{0%{transform:scale(.6);opacity:.45}100%{transform:scale(1.6);opacity:0}}
.rot{position:absolute;left:0;top:0;width:56px;height:56px;transition:none}
.cone{position:absolute;left:8px;top:-34px;width:40px;height:40px;background:linear-gradient(to top,rgba(255,236,150,.6),rgba(255,236,150,0));clip-path:polygon(34% 100%,66% 100%,100% 0,0 0);pointer-events:none}
.moving .rot svg{animation:bob .45s ease-in-out infinite}
@keyframes bob{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-1.5px) scale(1.04)}}
.pin{width:22px;height:22px;border-radius:50% 50% 50% 0;background:#EF4444;transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)}
.leaflet-control-attribution{font-size:9px}
</style></head><body><div id="map"></div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
<script>
var KIND='${kind}', COLOR='${routeColor}';
function post(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));}
var SVG={
car:'<svg viewBox="0 0 48 48" width="56" height="56"><defs><linearGradient id="cb" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3B8AF8"/><stop offset=".5" stop-color="#1D6FE8"/><stop offset="1" stop-color="#0F47A8"/></linearGradient></defs><rect x="8" y="9" width="5" height="10" rx="2" fill="#111827"/><rect x="35" y="9" width="5" height="10" rx="2" fill="#111827"/><rect x="8" y="30" width="5" height="10" rx="2" fill="#111827"/><rect x="35" y="30" width="5" height="10" rx="2" fill="#111827"/><rect x="12" y="3" width="24" height="42" rx="10" fill="url(#cb)" stroke="#fff" stroke-width="1.6"/><rect x="15" y="5" width="18" height="9" rx="5" fill="#fff" opacity=".2"/><path d="M16 15 Q24 11 32 15 L31 23 H17Z" fill="#D6E9FF"/><path d="M18 16 Q24 13.5 30 16 L29.6 18 Q24 16 18.4 18Z" fill="#fff" opacity=".7"/><rect x="16" y="23" width="16" height="9" rx="3" fill="#1555B5"/><path d="M17 32 H31 L32 37 Q24 40 16 37Z" fill="#A9CBF7"/><rect x="9" y="17" width="4" height="3" rx="1" fill="#0F47A8"/><rect x="35" y="17" width="4" height="3" rx="1" fill="#0F47A8"/><circle cx="16.5" cy="5.8" r="1.7" fill="#FFF3B0"/><circle cx="31.5" cy="5.8" r="1.7" fill="#FFF3B0"/><rect x="15" y="42.6" width="5" height="1.6" rx=".8" fill="#FF4D4D"/><rect x="28" y="42.6" width="5" height="1.6" rx=".8" fill="#FF4D4D"/></svg>',
bike:'<svg viewBox="0 0 48 48" width="56" height="56"><rect x="22.3" y="2" width="3.4" height="12" rx="1.7" fill="#111827"/><rect x="22.3" y="34" width="3.4" height="12" rx="1.7" fill="#111827"/><path d="M20 14 Q24 11 28 14 L29 27 Q24 31 19 27Z" fill="#E5322D" stroke="#fff" stroke-width="1.2"/><rect x="20.5" y="27" width="7" height="9" rx="3" fill="#1F2937"/><rect x="13" y="12" width="22" height="3" rx="1.5" fill="#1F2937"/><circle cx="13" cy="13.5" r="1.8" fill="#4B5563"/><circle cx="35" cy="13.5" r="1.8" fill="#4B5563"/><path d="M17.5 26 L14 14" stroke="#1D6FE8" stroke-width="3" stroke-linecap="round"/><path d="M30.5 26 L34 14" stroke="#1D6FE8" stroke-width="3" stroke-linecap="round"/><ellipse cx="24" cy="27" rx="8" ry="4.4" fill="#1D6FE8" stroke="#fff" stroke-width="1.2"/><circle cx="24" cy="22" r="5.2" fill="#F5A623" stroke="#fff" stroke-width="1.2"/><path d="M20.5 21 Q24 18.5 27.5 21" stroke="#fff" stroke-width="1" fill="none" opacity=".8"/><circle cx="24" cy="4.2" r="1.8" fill="#FFF3B0"/></svg>',
auto:'<svg viewBox="0 0 48 48" width="56" height="56"><rect x="22" y="2.5" width="4" height="8" rx="2" fill="#111827"/><rect x="9" y="31" width="5" height="10" rx="2" fill="#111827"/><rect x="34" y="31" width="5" height="10" rx="2" fill="#111827"/><path d="M17 8 Q24 4 31 8 L35 22 L36 42 Q24 46 12 42 L13 22Z" fill="#16A34A" stroke="#fff" stroke-width="1.6"/><path d="M19 10 Q24 7 29 10 L30 16 H18Z" fill="#DCFCE7"/><path d="M20 10.5 Q24 8.5 28 10.5 L28.3 12 Q24 10.4 19.7 12Z" fill="#fff" opacity=".7"/><rect x="14" y="19" width="20" height="21" rx="5" fill="#FACC15" stroke="#CA8A04" stroke-width="1"/><path d="M24 19 V40 M19 19.5 V39.5 M29 19.5 V39.5" stroke="#CA8A04" stroke-width=".8" opacity=".7"/><circle cx="24" cy="6.8" r="1.6" fill="#FFF3B0"/><rect x="16" y="42" width="4" height="1.6" rx=".8" fill="#FF4D4D"/><rect x="28" y="42" width="4" height="1.6" rx=".8" fill="#FF4D4D"/></svg>'
};
var ZOOM=${zoom}, INT=${interactive ? 'true' : 'false'};
var map=L.map('map',{zoomControl:false,attributionControl:true,dragging:INT,touchZoom:INT,doubleClickZoom:INT,boxZoom:INT,keyboard:INT,tap:INT,zoomAnimation:true}).setView([${FALLBACK.latitude},${FALLBACK.longitude}],ZOOM);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap'}).addTo(map);
var veh=L.marker([${FALLBACK.latitude},${FALLBACK.longitude}],{icon:L.divIcon({className:'',iconSize:[56,56],iconAnchor:[28,28],html:'<div class="veh"><div class="halo"></div><div class="ring"></div><div class="rot" id="rot"><div class="shadow"></div><div class="cone"></div>'+SVG[KIND]+'</div></div>'}),zIndexOffset:1000,opacity:0}).addTo(map);
var destMarker=null, casing=null, line=null, routeCoords=[], steps=[], stepIdx=1;
var trail=[], trailLine=L.polyline([],{color:COLOR,weight:7,opacity:.3,lineCap:'round',lineJoin:'round'}).addTo(map);
var cur=null, curHead=0, follow=true, lastRoute=0, lastRoutePos=null, dest=null, anim=null;
map.on('dragstart',function(){follow=false;});
var demo=false, demoAnim=null, lastReal=null;
function dist(a,b){return map.distance(a,b);}
function bearing(a,b){var y=Math.sin((b[1]-a[1])*Math.PI/180)*Math.cos(b[0]*Math.PI/180);var x=Math.cos(a[0]*Math.PI/180)*Math.sin(b[0]*Math.PI/180)-Math.sin(a[0]*Math.PI/180)*Math.cos(b[0]*Math.PI/180)*Math.cos((b[1]-a[1])*Math.PI/180);return (Math.atan2(y,x)*180/Math.PI+360)%360;}
function setMoving(on){var e=document.querySelector('.veh');if(e){if(on)e.classList.add('moving');else e.classList.remove('moving');}}
function setRot(h){var r=document.getElementById('rot');if(r)r.style.transform='rotate('+h+'deg)';}
function instr(s){var m=s.maneuver,mod=m.modifier||'',n=s.name||'',t=m.type;
 if(t==='arrive')return 'Arrive at destination';
 if(t==='depart')return 'Head '+(mod||'ahead')+(n?' on '+n:'');
 if(t==='roundabout'||t==='rotary')return 'Take the roundabout'+(n?' to '+n:'');
 var v=mod==='uturn'?'Make a U-turn':(mod==='straight'?'Continue straight':'Turn '+mod);
 return v+(n?' onto '+n:'');}
function updateStep(){
 if(!cur||!steps.length)return;
 while(stepIdx<steps.length-1&&dist(cur,[steps[stepIdx].maneuver.location[1],steps[stepIdx].maneuver.location[0]])<30)stepIdx++;
 var s=steps[Math.min(stepIdx,steps.length-1)];
 post({t:'step',text:instr(s),distM:Math.round(dist(cur,[s.maneuver.location[1],s.maneuver.location[0]]))});}
function drawRoute(r){
 routeCoords=r.geometry.coordinates.map(function(c){return [c[1],c[0]];});
 if(casing){map.removeLayer(casing);map.removeLayer(line);}
 casing=L.polyline(routeCoords,{color:'#fff',weight:9,opacity:.95}).addTo(map);
 line=L.polyline(routeCoords,{color:COLOR,weight:5,opacity:1}).addTo(map);
 steps=[];r.legs.forEach(function(l){steps=steps.concat(l.steps);});stepIdx=1;
 post({t:'route',distanceM:r.distance,durationS:r.duration});updateStep();}
function fetchRoute(force){
 if(demo||!cur||!dest)return;
 var now=Date.now();
 if(!force&&(now-lastRoute<15000||(lastRoutePos&&dist(cur,lastRoutePos)<40)))return;
 lastRoute=now;lastRoutePos=cur.slice();
 var url='https://router.project-osrm.org/route/v1/driving/'+cur[1]+','+cur[0]+';'+dest[1]+','+dest[0]+'?overview=full&geometries=geojson&steps=true';
 fetch(url).then(function(r){return r.json();}).then(function(j){
  if(j&&j.routes&&j.routes[0])drawRoute(j.routes[0]);else post({t:'error'});
 }).catch(function(){post({t:'error'});});}
window.setDest=function(lat,lng){
 if(demo)window.stopDemo();
 dest=[lat,lng];
 if(destMarker)destMarker.setLatLng(dest);
 else destMarker=L.marker(dest,{icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,22],html:'<div class="pin"></div>'})}).addTo(map);
 fetchRoute(true);};
window.clearDest=function(){
 dest=null;routeCoords=[];steps=[];
 if(destMarker){map.removeLayer(destMarker);destMarker=null;}
 if(casing){map.removeLayer(casing);map.removeLayer(line);casing=null;line=null;}
 post({t:'noroute'});};
var extra=[], hots=[];
window.setMarkers=function(list){
 extra.forEach(function(m){map.removeLayer(m);});extra=[];
 list.forEach(function(o){var c=o.color||'#16A34A';
  extra.push(L.marker([o.lat,o.lng],{icon:L.divIcon({className:'',iconSize:[22,22],iconAnchor:[11,22],html:'<div class="pin" style="background:'+c+'"></div>'})}).addTo(map));});};
window.setHotspots=function(list){
 hots.forEach(function(m){map.removeLayer(m);});hots=[];
 list.forEach(function(o){
  hots.push(L.marker([o.lat,o.lng],{icon:L.divIcon({className:'',iconSize:[60,26],iconAnchor:[30,13],html:'<div class="hot">'+o.label+'</div>'})}).addTo(map));});};
window.setDriver=function(lat,lng,head){
 var to=[lat,lng];
 lastReal=to;
 if(demo)return;
 if(!cur){cur=to;trail=[to];veh.setLatLng(to);veh.setOpacity(1);if(head!=null)curHead=head;setRot(curHead);map.setView(to,ZOOM,{animate:false});fetchRoute(true);return;}
 var from=cur.slice(),h0=curHead,h1=head;
 if(h1==null){h1=dist(from,to)>3?bearing(from,to):curHead;}
 var dh=((h1-h0+540)%360)-180;
 var t0=performance.now(),gap=t0-(window._lt||(t0-900)),D=Math.min(1300,Math.max(450,gap));window._lt=t0;
 if(anim)cancelAnimationFrame(anim);
 function step(t){
  var r=Math.min(1,(t-t0)/D);
  var k=r<.5?2*r*r:1-Math.pow(-2*r+2,2)/2;
  var p=[from[0]+(to[0]-from[0])*k,from[1]+(to[1]-from[1])*k];
  cur=p;veh.setLatLng(p);curHead=(h0+dh*k+360)%360;setRot(curHead);
  trailLine.setLatLngs(trail.concat([p]));
  if(follow)map.setView(p,map.getZoom(),{animate:false});
  if(r<1)anim=requestAnimationFrame(step);else{setMoving(false);trail.push(to);if(trail.length>14)trail.shift();updateStep();fetchRoute(false);}
 }
 if(dist(from,to)>2)setMoving(true);
 anim=requestAnimationFrame(step);};
// Demo drive: moves the vehicle along the last part of the route (max 1.5 km).
window.startDemo=function(){
 if(demo||routeCoords.length<2)return;
 var pts=routeCoords.slice(), cum=[0], i;
 for(i=1;i<pts.length;i++)cum.push(cum[i-1]+dist(pts[i-1],pts[i]));
 var total=cum[cum.length-1];if(total<5)return;
 var marks=[0];for(i=1;i<steps.length;i++)marks.push(marks[i-1]+steps[i-1].distance);
 var len=Math.min(total,1500), begin=total-len, D=Math.max(8000,len/40*1000), t0=null, lastPost=0;
 demo=true;follow=true;trail=[];
 if(anim)cancelAnimationFrame(anim);
 function at(d){var j=1;while(j<cum.length-1&&cum[j]<d)j++;var seg=cum[j]-cum[j-1],k=seg?(d-cum[j-1])/seg:1;var a=pts[j-1],b=pts[j];return {p:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],h:bearing(a,b)};}
 var first=at(begin);cur=first.p;curHead=first.h;veh.setLatLng(cur);setRot(curHead);map.setView(cur,ZOOM,{animate:false});setMoving(true);
 function tick(t){
  if(t0===null)t0=t;
  var r=Math.min(1,(t-t0)/D), d=begin+len*r, q=at(d);
  cur=q.p;curHead=(curHead+(((q.h-curHead+540)%360)-180)*.15+360)%360;
  veh.setLatLng(cur);setRot(curHead);
  trail.push(cur);if(trail.length>60)trail.shift();trailLine.setLatLngs(trail);
  if(follow)map.setView(cur,map.getZoom(),{animate:false});
  if(steps.length&&(t-lastPost>400||r===1)){lastPost=t;var n=1;while(n<steps.length-1&&marks[n]<=d)n++;n=Math.min(n,steps.length-1);post({t:'step',text:instr(steps[n]),distM:Math.max(0,Math.round(marks[n]-d))});}
  if(r<1)demoAnim=requestAnimationFrame(tick);else{setMoving(false);post({t:'demoEnd'});}
 }
 demoAnim=requestAnimationFrame(tick);};
window.stopDemo=function(){
 if(!demo)return;
 demo=false;cancelAnimationFrame(demoAnim);post({t:'demoOff'});setMoving(false);follow=true;trail=[];trailLine.setLatLngs([]);stepIdx=1;
 if(lastReal){cur=lastReal.slice();trail=[cur.slice()];veh.setLatLng(cur);map.setView(cur,ZOOM,{animate:false});updateStep();}};
window.recenter=function(){follow=true;if(cur)map.setView(cur,ZOOM,{animate:true});};
window.overview=function(){follow=false;if(routeCoords.length)map.fitBounds(L.latLngBounds(routeCoords),{padding:[50,50]});};
post({t:'ready'});
</script></body></html>`;
}

export function LiveNavMap({
  driverCoords,
  destination,
  markers,
  hotspots,
  zoom = 17,
  interactive = true,
  topLeftOverlay,
  topRightOverlay,
  vehicleKind = 'car',
  height = 240,
  style,
  recenterSignal = 0,
  overviewSignal = 0,
  showBanner = true,
  onRouteInfo,
  leftStackOverlay,
}: LiveNavMapProps) {
  const { colors, radii, spacing, typography } = useTheme();
  const webRef = useRef<WebViewHandle>(null);
  // Counts map loads, so destination and position are sent again after a reload.
  const [ready, setReady] = useState(0);
  const [hasRoute, setHasRoute] = useState(false);
  const [demo, setDemo] = useState<'off' | 'driving' | 'done'>('off');
  const showDemoButton = process.env.EXPO_PUBLIC_DEMO_MODE !== 'false' && isDemoMode();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState<{ text: string; distM: number } | null>(null);

  const routeColor = colors.primary;
  const html = useMemo(
    () => buildHtml(vehicleKind, routeColor, zoom, interactive),
    [vehicleKind, routeColor, zoom, interactive],
  );

  const run = useCallback((js: string) => {
    webRef.current?.injectJavaScript(`${js};true;`);
  }, []);

  // Destination (also re-routes when it changes). Without one, no route is drawn.
  const destLat = destination?.latitude;
  const destLng = destination?.longitude;
  useEffect(() => {
    if (!ready) return;
    if (destLat == null || destLng == null) {
      run('window.clearDest()');
      return;
    }
    run(`window.setDest(${destLat},${destLng})`);
  }, [ready, destLat, destLng, run]);

  // Extra pins and demand hotspots.
  const markersJson = JSON.stringify(
    (markers ?? []).map((m) => ({ lat: m.latitude, lng: m.longitude, color: m.color })),
  );
  const hotspotsJson = JSON.stringify(
    (hotspots ?? []).map((h) => ({
      lat: h.latitude,
      lng: h.longitude,
      label: String(h.label).replace(/[<>&]/g, ''),
    })),
  );
  useEffect(() => {
    if (ready) run(`window.setMarkers(${markersJson})`);
  }, [ready, markersJson, run]);
  useEffect(() => {
    if (ready) run(`window.setHotspots(${hotspotsJson})`);
  }, [ready, hotspotsJson, run]);

  // Live driver position.
  const lat = driverCoords?.latitude;
  const lng = driverCoords?.longitude;
  const heading = driverCoords?.heading;
  useEffect(() => {
    if (!ready || lat == null || lng == null) return;
    run(`window.setDriver(${lat},${lng},${typeof heading === 'number' && heading >= 0 ? heading : 'null'})`);
  }, [ready, lat, lng, heading, run]);

  useEffect(() => {
    if (ready && recenterSignal > 0) run('window.recenter()');
  }, [ready, recenterSignal, run]);

  useEffect(() => {
    if (ready && overviewSignal > 0) run('window.overview()');
  }, [ready, overviewSignal, run]);

  const toggleDemo = () => {
    if (demo === 'off') {
      run('window.startDemo()');
      setDemo('driving');
    } else {
      run('window.stopDemo()');
      setDemo('off');
    }
  };

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as {
        t: string;
        distanceM?: number;
        durationS?: number;
        text?: string;
        distM?: number;
      };
      if (m.t === 'ready') {
        setReady((n) => n + 1);
        setHasRoute(false);
        setDemo('off');
      } else if (m.t === 'noroute') {
        setHasRoute(false);
        setStep(null);
        setFailed(false);
      } else if (m.t === 'demoEnd') setDemo('done');
      else if (m.t === 'demoOff') setDemo('off');
      else if (m.t === 'route') {
        setFailed(false);
        setHasRoute(true);
        onRouteInfo?.({ distanceM: m.distanceM ?? 0, durationS: m.durationS ?? 0 });
      } else if (m.t === 'step') setStep({ text: m.text ?? '', distM: m.distM ?? 0 });
      else if (m.t === 'error') setFailed(true);
    } catch {
      /* ignore malformed messages */
    }
  };

  const distLabel = step
    ? step.distM >= 1000
      ? `${(step.distM / 1000).toFixed(1)} km`
      : `${Math.round(step.distM / 10) * 10} m`
    : '';

  return (
    <View style={[styles.wrap, { height, borderRadius: radii.xl }, style]}>
      <View style={StyleSheet.absoluteFill} pointerEvents={interactive ? 'auto' : 'none'}>
        <MapWebView
          ref={webRef}
          originWhitelist={['*']}
          source={{ html, baseUrl: 'https://localhost' }}
          onMessage={onMessage}
          javaScriptEnabled
          domStorageEnabled
          scrollEnabled={false}
          bounces={false}
          overScrollMode="never"
          style={styles.web}
        />
      </View>
      {showBanner && (step || failed) ? (
        <View
          pointerEvents="none"
          style={[
            styles.banner,
            { backgroundColor: failed && !step ? colors.surface : colors.primary, borderRadius: radii.md },
          ]}
        >
          <Icon
            name={failed && !step ? 'AlertTriangle' : 'Navigation'}
            size={18}
            color={failed && !step ? colors.textPrimary : colors.onPrimary}
            strokeWidth={2.2}
          />
          <Text
            numberOfLines={2}
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.bodyStrong,
              { flex: 1, color: failed && !step ? colors.textPrimary : colors.onPrimary },
            ]}
          >
            {failed && !step ? 'Route unavailable. Check your connection.' : step?.text}
          </Text>
          {step ? (
            <Text
              maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
              style={[typography.bodyStrong, { color: colors.onPrimary, fontVariant: ['tabular-nums'] }]}
            >
              {distLabel}
            </Text>
          ) : null}
        </View>
      ) : null}
      {showDemoButton && hasRoute ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={demo === 'off' ? 'Start demo drive' : 'Stop demo drive'}
          onPress={toggleDemo}
          style={[
            styles.demoBtn,
            {
              backgroundColor: demo === 'off' ? colors.primary : colors.surface,
              borderColor: colors.primary,
              borderRadius: radii.md,
            },
          ]}
        >
          <Icon
            name={demo === 'off' ? 'Navigation' : 'X'}
            size={16}
            color={demo === 'off' ? colors.onPrimary : colors.textPrimary}
            strokeWidth={2.2}
          />
          <Text
            maxFontSizeMultiplier={MAX_FONT_SCALE_DENSE}
            style={[
              typography.caption,
              { fontWeight: '700', color: demo === 'off' ? colors.onPrimary : colors.textPrimary },
            ]}
          >
            {demo === 'off' ? 'Demo drive' : demo === 'driving' ? 'Stop demo' : 'Reset demo'}
          </Text>
        </Pressable>
      ) : null}
      {topLeftOverlay ? <View style={[styles.overlay, { top: 10, left: 10 }]}>{topLeftOverlay}</View> : null}
      {topRightOverlay ? (
        <View style={[styles.overlay, { top: 10, right: 10 }]}>{topRightOverlay}</View>
      ) : null}
      {leftStackOverlay ? (
        <View style={[styles.overlay, { bottom: spacing.sm, left: spacing.sm }]}>
          {leftStackOverlay}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { overflow: 'hidden', width: '100%' },
  web: { flex: 1, backgroundColor: 'transparent' },
  banner: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  overlay: { position: 'absolute' },
  demoBtn: {
    position: 'absolute',
    right: 10,
    bottom: 22,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
});