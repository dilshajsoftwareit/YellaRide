import SupportComplaints from './SupportComplaints';
import CallCenter from './CallCenter';
import SupportOverview from './SupportOverview';
import ComplaintsManagement from './ComplaintsManagement';
import ResolutionTracking from './ResolutionTracking';
import SupportDemoModule from './SupportDemoModule';
import ComingSoonSupport from './ComingSoonSupport';
import './support.css';
import './support-pages.css';
import './support-upgrade.css';
import './support-no-redirect.css';

export default function SupportHub({page='Support Overview',setActivePage,passengers=[],drivers=[],rideRecords=[],user}) {
 const go=setActivePage||(()=>{});
 if(page==='Support & Complaints'||page==='Support Overview') return <SupportOverview onNavigate={go}/>;
 if(page==='Support Tickets') return <div className="ys-ticket-wrap"><header className="ys-heading"><div><h1>Support Tickets</h1><p>Search, reply, assign and resolve tickets from one workspace.</p></div></header><SupportComplaints user={user}/></div>;
 if(page==='Complaints Management') return <ComplaintsManagement onNavigate={go}/>;
 if(page==='Resolution Tracking') return <ResolutionTracking onNavigate={go}/>;
 if(page==='Call Center') return <CallCenter passengers={passengers} drivers={drivers} rideRecords={rideRecords} user={user} onOpenTickets={()=>go('Support Tickets')}/>;
 if(page==='AI Support Chatbot') return <ComingSoonSupport title={page}/>;
 return <SupportDemoModule page={page} onNavigate={go} passengers={passengers} drivers={drivers}/>;
}
