import SupportOverview from '../pages/support/SupportOverview';
import TicketManagement from '../pages/support/TicketManagement';
import ComplaintsManagement from '../pages/support/ComplaintsManagement';
import ComplaintInvestigation from '../pages/support/ComplaintInvestigation';
import ResolutionEscalation from '../pages/support/ResolutionEscalation';
import RefundsPayments from '../pages/support/RefundsPayments';
import CustomerDriverLookup from '../pages/support/CustomerDriverLookup';
import SafetyEmergency from '../pages/support/SafetyEmergency';
import CallCenter from '../pages/support/CallCenter';
import KnowledgeBase from '../pages/support/KnowledgeBase';
import SupportFeedback from '../pages/support/SupportFeedback';
import SupportActivityLog from '../pages/support/SupportActivityLog';

const SUPPORT_PAGES = {
  overview: SupportOverview,
  tickets: TicketManagement,
  complaints: ComplaintsManagement,
  investigation: ComplaintInvestigation,
  resolution: ResolutionEscalation,
  refunds: RefundsPayments,
  lookup: CustomerDriverLookup,
  safety: SafetyEmergency,
  calls: CallCenter,
  knowledge: KnowledgeBase,
  feedback: SupportFeedback,
  activity: SupportActivityLog
};

export default function SupportPages({ page = 'overview', ...props }) {
  const Component = SUPPORT_PAGES[page] || SupportOverview;
  return <Component {...props} />;
}
