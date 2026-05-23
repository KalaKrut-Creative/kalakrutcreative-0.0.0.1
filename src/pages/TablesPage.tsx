import React from 'react';
import ArtistPage from '@/pages/ArtistPage';
import DAOMemberPage from '@/pages/DAOMemberPage';
import DAOProposalPage from '@/pages/DAOProposalPage';
import DaoGovernorPage from '@/pages/DaoGovernorPage';
import EventPage from '@/pages/EventPage';
import EventTicketPage from '@/pages/EventTicketPage';
import HRDPage from '@/pages/HRDPage';
import OrganizerPage from '@/pages/OrganizerPage';
import RevellerPage from '@/pages/RevellerPage';
import ServiceProviderPage from '@/pages/ServiceProviderPage';
import SponsorPage from '@/pages/SponsorPage';
import SupportRequestsPage from '@/pages/SupportRequestsPage';
import TreasuryPage from '@/pages/TreasuryPage';
import VenuePage from '@/pages/VenuePage';
import ProposalPage from '@/pages/ProposalPage';
import RosterBookingPage from '@/pages/RosterBookingPage';
import MarketplacePage from '@/pages/MarketplacePage';
import RosterPage from '@/pages/RosterPage';
import { UserRole } from '@/types';
import RosterRealDataTable from '@/components/tables/RosterRealDataTable';
import ContractFactoryRealDataTable from '@/components/tables/ContractFactoryRealDataTable';
import ContractsDashboard from '@/components/ContractsDashboard';
import { Users, Calendar, MapPin, Store, Ticket, FileSignature, MessageSquare, Landmark, UserPlus, Table } from 'lucide-react';


interface TablesPageProps {
  activeView: string;
  onNavigate: (view: string) => void;
  currentUserRole: UserRole;
  currentUserId: string;
}

const ALL_USER_ROLES = Object.values(UserRole);

const allTableNavItems = [
    { view: 'artists', label: 'Artists', icon: <Users size={28}/>, roles: ALL_USER_ROLES },
    { view: 'events', label: 'Events', icon: <Calendar size={28}/>, roles: ALL_USER_ROLES },
    { view: 'venues', label: 'Venues', icon: <MapPin size={28}/>, roles: ALL_USER_ROLES },
    { view: 'organizers', label: 'Organizers', icon: <Users size={28}/>, roles: ALL_USER_ROLES },
    { view: 'sponsors', label: 'Sponsors', icon: <Users size={28}/>, roles: ALL_USER_ROLES },
    { view: 'revellers', label: 'Revellers', icon: <Users size={28}/>, roles: ALL_USER_ROLES },
    { view: 'service-providers', label: 'Service Providers', icon: <Users size={28}/>, roles: ALL_USER_ROLES },
    { view: 'marketplace-table', label: 'Marketplace Items', icon: <Store size={28}/>, roles: ALL_USER_ROLES },
    { view: 'event-tickets', label: 'Event Tickets', icon: <Ticket size={28}/>, roles: ALL_USER_ROLES },
    { view: 'contractfactory', label: 'Contracts & Agreements', icon: <FileSignature size={28}/>, roles: ALL_USER_ROLES },
    { view: 'proposals', label: 'Proposals', icon: <FileSignature size={28}/>, roles: ALL_USER_ROLES },
    { view: 'roster-bookings', label: 'Roster Bookings', icon: <Calendar size={28}/>, roles: ALL_USER_ROLES },
    { view: 'roster', label: 'Roster', icon: <Users size={28}/>, roles: [UserRole.ARTIST, UserRole.DAO_MEMBER, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'onboarding', label: 'Onboarding', icon: <UserPlus size={28}/>, roles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'support-requests', label: 'All Support', icon: <MessageSquare size={28}/>, roles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'my-support-tickets', label: 'My Support', icon: <MessageSquare size={28}/>, roles: ALL_USER_ROLES },
    { view: 'hrds', label: 'HRDs', icon: <Users size={28}/>, roles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'tables', label: 'All Tables', icon: <Table size={28}/>, roles: [UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'treasury', label: 'Treasury', icon: <Landmark size={28}/>, roles: [UserRole.DAO_GOVERNOR, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'dao-members', label: 'DAO Members', icon: <Users size={28}/>, roles: [UserRole.DAO_MEMBER, UserRole.DAO_GOVERNOR, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
    { view: 'dao-governors', label: 'DAO Governors', icon: <Users size={28}/>, roles: [UserRole.DAO_GOVERNOR, UserRole.ADMIN, UserRole.SYSTEM_ADMIN_LIVE] },
  ];

  interface ActionCardProps {
    icon: React.ReactNode;
    title: string;
    subtitle: string;
    onClick: () => void;
  }

  const ActionCard: React.FC<ActionCardProps> = ({ icon, title, subtitle, onClick }) => (
    <div
      onClick={onClick}
      className="bg-kala-800/50 border border-kala-700 rounded-xl p-5 text-center flex flex-col items-center justify-center gap-3 cursor-pointer group hover:bg-kala-800 transition-colors transform hover:-translate-y-1 duration-300"
    >
      <div className="text-cyan-400 group-hover:scale-110 transition-transform">
        {icon}
      </div>
      <div>
        <h4 className="font-bold text-white group-hover:text-cyan-300 transition-colors">{title}</h4>
        <p className="text-xs text-kala-400">{subtitle}</p>
      </div>
    </div>
  );

const TablesPage: React.FC<TablesPageProps> = ({ activeView, onNavigate, currentUserRole, currentUserId }) => {
  const passProps = { onNavigate, currentUserRole, currentUserId };
  
  const normalizeRole = (role: string) => role.toLowerCase().replace(/_|-|\s/g, '');

  const navItemsForUser = allTableNavItems.filter(item => 
    item.roles.map(r => normalizeRole(r)).includes(normalizeRole(currentUserRole))
  );

  switch (activeView) {
    case 'artists':
      return <ArtistPage {...passProps} />;
    case 'dao-members':
      return <DAOMemberPage {...passProps} />;
    case 'dao-proposals':
      return <DAOProposalPage {...passProps} />;
    case 'dao-governors':
      return <DaoGovernorPage {...passProps} />;
    case 'events':
      return <EventPage {...passProps} />;
    case 'event-tickets':
      return <EventTicketPage {...passProps} />;
    case 'hrds':
      return <HRDPage onNavigate={onNavigate} />;
    case 'organizers':
      return <OrganizerPage {...passProps} />;
    case 'revellers':
      return <RevellerPage {...passProps} />;
    case 'service-providers':
      return <ServiceProviderPage {...passProps} />;
    case 'sponsors':
      return <SponsorPage {...passProps} />;
    case 'support-requests':
      return <SupportRequestsPage {...passProps} />;
    case 'treasury':
      return <TreasuryPage {...passProps} />;
    case 'venues':
      return <VenuePage {...passProps} />;
    case 'proposals':
        return <ProposalPage {...passProps} />;
    case 'roster-bookings':
        return <RosterBookingPage {...passProps} />;
    case 'marketplace':
        return <MarketplacePage {...passProps} />;
    case 'marketplace-table':
        return <MarketplacePage {...passProps} />;
    case 'roster':
        return <RosterPage {...passProps} />;
    case 'roster_management':
        return <RosterRealDataTable currentUserId={currentUserId} />;
    case 'contractfactory':
        return <ContractFactoryRealDataTable currentUserRole={currentUserRole} currentUserId={currentUserId} />;
    case 'contracts':
        return <ContractsDashboard />;
    default:
        return (
            <div className="space-y-4">
              <h2 className="text-xl font-bold text-white">All Tables</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                {navItemsForUser.map(item => (
                    <ActionCard
                        key={item.view}
                        icon={item.icon}
                        title={item.label}
                        subtitle={`View ${item.label} Data`}
                        onClick={() => onNavigate(item.view)}
                    />
                ))}
              </div>
            </div>
          );
  }
};

export default TablesPage;
