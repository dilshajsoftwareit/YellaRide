
// import { hasPageAccess } from '../config/rolePermissions';

// import {
//   CarFront,
//   MessageSquare,
//   ArrowLeftRight
// } from 'lucide-react';

// import './AdminLayout.css';

// const supportMenu = [
//   { name: 'Support & Complaints', icon: MessageSquare }
// ];

// export default function SupportLayout({
//   activePage,
//   setActivePage,
//   onSwitchWorkspace,
//   currentRole,
//   onRoleChange,
//   children
// }) {
//   return (
//     <div className="workspace-layout support-workspace">

//       <aside className="workspace-sidebar">

//         <div className="workspace-brand">
//           <div className="workspace-brand-icon">
//             <CarFront size={22} />
//           </div>

//           <div>
//             <h2>YellaRide</h2>
//             <span>SUPPORT PANEL</span>
//           </div>
//         </div>

//         <div className="workspace-menu">

//           <p className="workspace-section-label">
//             CUSTOMER SUPPORT
//           </p>

//           {supportMenu
//             .filter(item => hasPageAccess(currentRole, item.name))
//             .map((item) => {
//               const Icon = item.icon;

//               return (
//                 <button
//                   key={item.name}
//                   className={`workspace-menu-item ${
//                     activePage === item.name ? 'active' : ''
//                   }`}
//                   onClick={() => setActivePage(item.name)}
//                 >
//                   <Icon size={17} />
//                   <span>{item.name}</span>
//                 </button>
//               );
//             })}

//         </div>

//         {currentRole === 'SUPER_ADMIN' && (
//           <div className="workspace-switch-area">
//             <button
//               className="workspace-switch-button"
//               onClick={onSwitchWorkspace}
//             >
//               <ArrowLeftRight size={18} />
//               <span>Switch Workspace</span>
//             </button>
//           </div>
//         )}

//       </aside>

//       <main className="workspace-main">

//         <header className="workspace-header">

//           <div>
//             <h3>{activePage}</h3>
//             <p>YellaRide / Support / {activePage}</p>
//           </div>

//           <div className="role-selector-container">
//             <label>Current Role</label>

//             <select
//               className="role-selector"
//               value={currentRole}
//               onChange={(e) => onRoleChange(e.target.value)}
//             >
//               <option value="SUPER_ADMIN">Super Admin</option>
//               <option value="ADMIN">Admin</option>
//               <option value="OPERATIONS_MANAGER">Operations Manager</option>
//               <option value="SUPPORT_AGENT">Support Agent</option>
//             </select>
//           </div>

//         </header>

//         <section className="workspace-content">
//           {children}
//         </section>

//       </main>

//     </div>
//   );
// }


import { LayoutDashboard, Ticket, MessageSquare, Clock3, Users, CarFront, BookOpen, BarChart3, Star, Bot, Phone } from 'lucide-react';
import WorkspaceShell from './WorkspaceShell';
const supportMenu = [
  { name:'Support Overview', icon:LayoutDashboard },
  { name:'Support Tickets', icon:Ticket },
  { name:'Complaints Management', icon:MessageSquare },
  { name:'Resolution Tracking', icon:Clock3 },
  { name:'Call Center', icon:Phone },
  { name:'Passenger Support', icon:Users },
  { name:'Driver Support', icon:CarFront },
  { name:'Knowledge Base / FAQs', icon:BookOpen },
  { name:'Support Reports', icon:BarChart3 },
  { name:'Feedback Analytics', icon:Star },
  { name:'AI Support Chatbot', icon:Bot }
];
export default function SupportLayout(props){return <WorkspaceShell {...props} className="support-workspace" panelName="SUPPORT PANEL" sectionLabel="CUSTOMER SUPPORT" workspaceName="Support" menu={supportMenu}/>;}
