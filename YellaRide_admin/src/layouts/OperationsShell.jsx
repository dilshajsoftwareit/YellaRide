import { Fragment, useState } from 'react';
import { Menu, X, PanelLeftClose, PanelLeftOpen, LogOut } from 'lucide-react';
import './operations-shell.css';
export default function OperationsShell({className='',panelName,menu,activePage,setActivePage,user,onLogout,children}) {
 const [collapsed,setCollapsed]=useState(false), [mobile,setMobile]=useState(false);
 const navigate=(page)=>{setActivePage(page);setMobile(false)};
 return <div className={`ops-shell ${className} ${collapsed?'ops-collapsed':''} ${mobile?'ops-mobile-open':''}`}>
  <button className="ops-backdrop" onClick={()=>setMobile(false)} aria-label="Close navigation" />
  <aside className="ops-sidebar">
   <div className="ops-brandline"><button className="ops-brand" onClick={()=>navigate('Operations Overview')} title="Operations Overview"><span className="ops-brandmark">Y</span><span className="ops-brandtext"><strong>YellaRide</strong><small>OPERATIONS CENTER</small></span></button><button className="ops-collapse" onClick={()=>setCollapsed(v=>!v)} title={collapsed?'Expand sidebar':'Collapse sidebar'}>{collapsed?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button><button className="ops-mobile-close" onClick={()=>setMobile(false)}><X size={19}/></button></div>
   <nav className="ops-nav">{menu.map((item,i)=>{const Icon=item.icon;const group=item.section&&item.section!==menu[i-1]?.section;return <Fragment key={item.name}>{group&&<div className="ops-nav-section">{item.section}</div>}<button title={item.name} className={`ops-navlink ${activePage===item.name?'active':''}`} onClick={()=>navigate(item.name)}><Icon size={18}/><span>{item.label||item.name}</span></button></Fragment>})}</nav>
   <button className="ops-logout" onClick={onLogout}><LogOut size={18}/><span>Logout</span></button>
  </aside>
  <div className="ops-main"><header className="ops-topbar"><div className="ops-top-left"><button className="ops-mobile-menu" onClick={()=>setMobile(true)} aria-label="Open navigation"><Menu size={22}/></button><div><h1>{activePage==='DemandRadar'?'Demand Radar':activePage}</h1><p>YellaRide / Operations</p></div></div><div className="ops-user"><span className="ops-user-name">{user?.name||'Operations Manager'}</span><span className="ops-user-avatar">{(user?.name||'O').slice(0,1).toUpperCase()}</span></div></header><main className="ops-content">{children}</main></div>
 </div>
}
