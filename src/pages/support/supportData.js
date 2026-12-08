import {useEffect,useState} from 'react';
import {initialTickets} from '../../data/supportSeed';
export const KEY='yellaride_support_tickets_v2';
export const SUPPORT_CHANGED='yellaride:support-changed';
export function loadSupportTickets(){
 try{
  const saved=JSON.parse(localStorage.getItem(KEY)||'null');
  if(Array.isArray(saved)){
   const map=new Map(saved.filter(t=>t?.id).map(t=>[t.id,t]));
   return [...initialTickets.map(t=>({...t,...(map.get(t.id)||{})})),...saved.filter(t=>t?.id&&!initialTickets.some(d=>d.id===t.id))];
  }
 }catch{/* fall back to demo data */}
 return initialTickets;
}
export function useSupportTickets(){
 const [tickets,setTickets]=useState(loadSupportTickets);
 useEffect(()=>{localStorage.setItem(KEY,JSON.stringify(tickets));window.dispatchEvent(new Event(SUPPORT_CHANGED));},[tickets]);
 useEffect(()=>{const onStorage=e=>{if(e.key===KEY)setTickets(loadSupportTickets())};window.addEventListener('storage',onStorage);return()=>window.removeEventListener('storage',onStorage)},[]);
 return [tickets,setTickets];
}
export const categoryColor={Payment:'blue',Ride:'purple',Driver:'orange',Technical:'pink',Earnings:'green',Safety:'pink'};
export const shortDate=(value)=>value||'Demo record';
