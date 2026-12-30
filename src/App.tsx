import { lazy, Suspense, useEffect } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { LATEST_UPDATE_HEADLINE } from './data/latestUpdate'
import Header from './components/Header'
import Footer from './components/Footer'
import { RequireRole } from './components/RequireRole'
import { AccessGate } from './components/AccessGate'
import { DevEnvironmentBadge } from './components/DevEnvironmentBadge'
import { DEV_BUSINESS, documentTitleFor, fromLegacyMigration, normaliseNext, SITE_HOME } from './lib/routes'
import HomePage from './pages/HomePage'
import NotFound from './pages/NotFound'
import { LoadingState } from './broker/PageHeader'
import { CONTROLS_HUB, LIFE_POLICIES_HUB, SETTINGS_HUB, TabbedHub } from './broker/shared/TabbedHub'

const ProductPage = lazy(() => import('./pages/ProductPage'))
const QuotePage = lazy(() => import('./pages/QuotePage'))
const ClaimsPage = lazy(() => import('./pages/ClaimsPage'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ContactPage = lazy(() => import('./pages/ContactPage'))
const LegalPage = lazy(() => import('./pages/LegalPage'))
const AssistPage = lazy(() => import('./pages/AssistPage'))
const DemoStudioPage = lazy(() => import('./pages/DemoStudioPage'))
const HelpPage = lazy(() => import('./pages/HelpPage'))
const FaqPage = lazy(() => import('./pages/FaqPage'))
const UpdatesPage = lazy(() => import('./pages/UpdatesPage'))
const PortalProposalPage = lazy(() => import('./pages/portal/PortalProposalPage'))
const BrokerLayout = lazy(() => import('./broker/BrokerLayout'))
const OverviewPage = lazy(() => import('./broker/OverviewPage'))
const WorkspacePage = lazy(() => import('./broker/WorkspacePage'))
const BookPage = lazy(() => import('./broker/book/BookPage'))
const CustomerAreaPage = lazy(() => import('./broker/customers/CustomerAreaPage'))
const RoutesPage = lazy(() => import('./broker/routes/RoutesPage'))
const RouteGuidePage = lazy(() => import('./broker/routes/RouteGuidePage'))
const BrokerSignUpPage = lazy(() => import('./pages/brokers/BrokerSignUpPage'))
const TeamJoinPage = lazy(() => import('./pages/brokers/TeamJoinPage'))
const ReferralEnquiryPage = lazy(() => import('./pages/ReferralEnquiryPage'))
const GrowthLayout = lazy(() => import('./growth/GrowthLayout'))
const GrowthBrokerMicrositePage = lazy(() => import('./growth/pages/BrokerMicrositePage'))
const GrowthLandingPage = lazy(() => import('./growth/pages/LandingPage'))
const GrowthToolPage = lazy(() => import('./growth/pages/ToolPage'))
const GrowthRadarPage = lazy(() => import('./growth/pages/GrowthRadarPage'))
const GrowthConnectionsPage = lazy(() => import('./growth/pages/GrowthConnectionsPage'))
const LeadIntelligencePage = lazy(() => import('./ava-leads/pages/LeadIntelligencePage'))
const FranchisePage = lazy(() => import('./broker/franchise/FranchisePage'))
const OutletPortalPage = lazy(() => import('./pages/outlet/OutletPortalPage'))
const OutletJoinPage = lazy(() => import('./pages/outlet/OutletJoinPage'))
const LeadsPage = lazy(() => import('./broker/LeadsPage'))
const BrokerQuotePage = lazy(() => import('./broker/BrokerQuotePage'))
const SampleMotorQuotePage = lazy(() => import('./broker/quotes/SampleMotorQuotePage'))
const ApprovalsPage = lazy(() => import('./broker/ApprovalsPage'))
const JobsPage = lazy(() => import('./broker/JobsPage'))
const JobDetailPage = lazy(() => import('./broker/JobDetailPage'))
const ClientsPage = lazy(() => import('./broker/commercial/ClientsPage'))
const CoverPage = lazy(() => import('./broker/commercial/CoverPage'))
const PersonalLinesPage = lazy(() => import('./broker/shortterm/PersonalLinesPage'))
const ShortTermPolicyPage = lazy(() => import('./broker/shortterm/PolicyPage'))
const PoliciesQueuePage = lazy(() => import('./broker/policies/PoliciesQueuePage'))
const PolicyDetailPage = lazy(() => import('./broker/policies/PolicyDetailPage'))
const ServiceRequestDetailPage = lazy(() => import('./broker/policies/ServiceRequestDetailPage'))
const VehicleReplacementFormPage = lazy(() => import('./broker/policies/VehicleReplacementFormPage'))
const ClaimsQueuePage = lazy(() => import('./broker/claims/ClaimsQueuePage'))
const ClaimDetailPage = lazy(() => import('./broker/claims/ClaimDetailPage'))
const ReportIncidentFormPage = lazy(() => import('./broker/claims/ReportIncidentFormPage'))
const RenewalsPage = lazy(() => import('./fintastic-ux/RenewalsPage'))
const WorkboardPage = lazy(() => import('./broker/workboard/WorkboardPage'))
const AdminWorkboardPage = lazy(() => import('./broker/admin/AdminWorkboardPage'))
const AdminRecordsPage = lazy(() => import('./broker/admin/AdminRecordsPage'))
const AdminActivityPage = lazy(() => import('./broker/admin/AdminActivityPage'))
const DesignSystemPage = lazy(() => import('./broker/admin/DesignSystemPage'))
const AccountPage = lazy(() => import('./broker/accounts/AccountPage'))
const ClientDetailPage = lazy(() => import('./broker/commercial/ClientDetailPage'))
const RiskTwinsPage = lazy(() => import('./broker/commercial/RiskTwinsPage'))
const TwinWorkspacePage = lazy(() => import('./broker/commercial/twin/TwinWorkspacePage'))
const AssessmentReportPage = lazy(() => import('./broker/commercial/twin/AssessmentReportPage'))
const SubmissionsPage = lazy(() => import('./broker/commercial/SubmissionsPage'))
const SubmissionPage = lazy(() => import('./broker/commercial/SubmissionPage'))
const SystemsPage = lazy(() => import('./broker/systems/SystemsPage'))
const BusinessHomePage = lazy(() => import('./pages/business/BusinessHomePage'))
const BusinessIndustriesPage = lazy(() => import('./pages/business/BusinessIndustriesPage'))
const BusinessCoverPage = lazy(() => import('./pages/business/BusinessCoverPage'))
const BusinessRiskReviewPage = lazy(() => import('./pages/business/BusinessRiskReviewPage'))
const PortalRiskProfilePage = lazy(() => import('./pages/portal/PortalRiskProfilePage'))
const PortalLifePage = lazy(() => import('./pages/portal/PortalLifePage'))
const PeoplePage = lazy(() => import('./broker/people/PeoplePage'))
const PersonPage = lazy(() => import('./broker/people/PersonPage'))
const PoliciesPage = lazy(() => import('./broker/life/PoliciesPage'))
const PolicyPage = lazy(() => import('./broker/life/PolicyPage'))
const AdvicePage = lazy(() => import('./broker/life/AdvicePage'))
const ServicingPage = lazy(() => import('./broker/life/ServicingPage'))
const ImportsPage = lazy(() => import('./broker/controls/ImportsPage'))
const ImportPage = lazy(() => import('./broker/controls/ImportPage'))
const ReconciliationsPage = lazy(() => import('./broker/controls/ReconciliationsPage'))
const ReconciliationPage = lazy(() => import('./broker/controls/ReconciliationPage'))
const ExceptionsPage = lazy(() => import('./broker/controls/ExceptionsPage'))
const EmployersPage = lazy(() => import('./broker/benefits/EmployersPage'))
const EmployerPage = lazy(() => import('./broker/benefits/EmployerPage'))
const PortalEmployerPage = lazy(() => import('./pages/portal/PortalEmployerPage'))
const PortalCellPage = lazy(() => import('./pages/portal/PortalCellPage'))
const FundsPage = lazy(() => import('./broker/funds/FundsPage'))
const FundPage = lazy(() => import('./broker/funds/FundPage'))
const InvestmentsPage = lazy(() => import('./broker/funds/InvestmentsPage'))
const PortfolioPage = lazy(() => import('./broker/funds/PortfolioPage'))
const TransfersPage = lazy(() => import('./broker/funds/TransfersPage'))
const TransferPage = lazy(() => import('./broker/funds/TransferPage'))
const CellsPage = lazy(() => import('./broker/specialist/CellsPage'))
const CellPage = lazy(() => import('./broker/specialist/CellPage'))
const GovernancePage = lazy(() => import('./broker/specialist/GovernancePage'))
const PackPage = lazy(() => import('./broker/specialist/PackPage'))
const InvestigationsPage = lazy(() => import('./broker/specialist/InvestigationsPage'))
const InvestigationPage = lazy(() => import('./broker/specialist/InvestigationPage'))
const ExecutivePage = lazy(() => import('./broker/specialist/ExecutivePage'))
const BrokerFinancialsPage = lazy(() => import('./broker/financials/BrokerFinancialsPage'))
const CommissionScalesPage = lazy(() => import('./broker/financials/CommissionScalesPage'))
const CompliancePage = lazy(() => import('./broker/specialist/CompliancePage'))
const SignInPage = lazy(() => import('./pages/auth/SignInPage'))
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'))
const JoinPage = lazy(() => import('./pages/brokers/JoinPage'))
const InvitePage = lazy(() => import('./pages/brokers/InvitePage'))
const InviteHelpPage = lazy(() => import('./pages/brokers/InviteHelpPage'))
const MyAreaPage = lazy(() => import('./pages/my/MyAreaPage'))
const MyBusinessPage = lazy(() => import('./pages/my/MyBusinessPage'))
const MyQuotesPage = lazy(() => import('./pages/my/MyQuotesPage'))
const MyClaimsPage = lazy(() => import('./pages/my/MyClaimsPage'))
const CustomerLayout = lazy(() => import('./pages/my/CustomerLayout'))
const CustomerReportIncidentPage = lazy(() => import('./pages/my/CustomerReportIncidentPage'))
const YourPagePreviewPage = lazy(() => import('./pages/your-page/YourPagePreviewPage'))
const BusinessPagePreviewPage = lazy(() => import('./pages/your-page/BusinessPagePreviewPage'))
const CustomerInvitePage = lazy(() => import('./pages/your-page/CustomerInvitePage'))
const PartnerTrackingPage = lazy(() => import('./pages/partners/PartnerTrackingPage'))
const ConciergeHomePage = lazy(() => import('./pages/concierge/ConciergeHomePage'))
const ConciergeNewRequestPage = lazy(() => import('./pages/concierge/ConciergeNewRequestPage'))
const ConciergeRequestPage = lazy(() => import('./pages/concierge/ConciergeRequestPage'))
const ConciergeQueuePage = lazy(() => import('./broker/concierge/ConciergeQueuePage'))
const ConciergeRequestDetailPage = lazy(() => import('./broker/concierge/ConciergeRequestDetailPage'))
const ServiceProvidersPage = lazy(() => import('./broker/concierge/ServiceProvidersPage'))
const PartnerConciergeQueuePage = lazy(() => import('./pages/partner/PartnerConciergeQueuePage'))
const PartnerConciergeRequestPage = lazy(() => import('./pages/partner/PartnerConciergeRequestPage'))
const OnboardingPage = lazy(() => import('./onboarding/OnboardingPage'))
const MigrationLayout = lazy(() => import('./pages/migration/MigrationLayout'))
const MigrationHomePage = lazy(() => import('./pages/migration/HomePage'))
const MigrationProductPage = lazy(() => import('./pages/migration/ProductPage'))
const MigrationCartrackPage = lazy(() => import('./pages/migration/CartrackPage'))
const PetsApp = lazy(() => import('./pets/PetsApp'))
const MigrationAboutPage = lazy(() => import('./pages/migration/AboutPage'))
const MigrationNewsPage = lazy(() => import('./pages/migration/NewsPage'))
const MigrationArticlePage = lazy(() => import('./pages/migration/ArticlePage'))
const MigrationOtherPage = lazy(() => import('./pages/migration/OtherPage'))
const MigrationSystemsPage = lazy(() => import('./pages/migration/SystemsPage'))
const MigrationWebsiteAdminPage = lazy(() => import('./pages/migration/admin/WebsiteAdminPage'))
const MigrationContactPage = lazy(() => import('./pages/migration/ContactPage'))
const MigrationPiPage = lazy(() => import('./pages/migration/PiPage'))
const MigrationTermsPage = lazy(() => import('./pages/migration/TermsPage'))
const MigrationSitemapPage = lazy(() => import('./pages/migration/SitemapPage'))
const MigrationBusinessPage = lazy(() => import('./pages/migration/BusinessPage'))
const MigrationBusinessRisksPage = lazy(() => import('./pages/migration/BusinessRisksPage'))
const MigrationFleetWorkspacePage = lazy(() => import('./pages/migration/FleetWorkspacePage'))
const MigrationSignInPage = lazy(() => import('./pages/migration/SignInPage'))
const MigrationAccountPage = lazy(() => import('./pages/migration/ProfileAccountPage'))
const CalculatorLibraryPage = lazy(() => import('./calculators/pages/CalculatorLibraryPage'))
const DeskMailPage = lazy(() => import('./pages/migration/admin/DeskMailPage'))
const ProfileOpsPage = lazy(() => import('./pages/migration/admin/ProfileOpsPage'))
const MigrationAccessPage = lazy(() => import('./pages/migration/AccessPage'))
const MigrationNotFoundPage = lazy(() => import('./pages/migration/NotFoundPage'))
const MigrationAvaMailPage = lazy(() => import('./pages/migration/ava/MailPage'))
const MigrationAvaLayout = lazy(() => import('./pages/migration/ava/MigrationAvaLayout'))
const MigrationAvaChatPage = lazy(() => import('./pages/migration/ava/AvaChatPage'))
const MigrationAvaQuotesPage = lazy(() => import('./pages/migration/ava/AvaQuotesPage'))
const MigrationAvaWorkspacePage = lazy(() => import('./pages/migration/ava/AvaWorkspacePage'))
const MigrationMcpPage = lazy(() => import('./pages/migration/ava/McpPage'))
const MigrationAppLayout = lazy(() => import('./migration-app/layout/MigrationAppLayout'))
const MigrationAppHome = lazy(() => import('./migration-app/pages/HomeRedirect'))
const MigrationAppMyDay = lazy(() => import('./migration-app/pages/MyDayPage'))
const MigrationAppCollections = lazy(() => import('./migration-app/pages/CollectionsPage'))
const MigrationAppCollectionDetail = lazy(() => import('./migration-app/pages/CollectionDetailPage'))
const MigrationAppProcesses = lazy(() => import('./migration-app/pages/ProcessesPage'))
const MigrationAppProcessDetail = lazy(() => import('./migration-app/pages/ProcessDetailPage'))
const MigrationAppItem = lazy(() => import('./migration-app/pages/ItemPage'))
const MigrationAppConcierge = lazy(() => import('./migration-app/pages/ConciergePage'))
const MigrationAppJourneys = lazy(() => import('./migration-app/pages/JourneysPage'))
const MigrationAppAva = lazy(() => import('./migration-app/pages/AvaPage'))
const MigrationAppDemos = lazy(() => import('./migration-app/demos/DemoHubPage'))
const MigrationAppCallMeBack = lazy(() => import('./migration-app/demos/callMeBack/CallMeBackWizard'))
const MigrationAppMyVehicles = lazy(() => import('./migration-app/demos/MyVehiclesPage'))
const MigrationAppHelp = lazy(() => import('./migration-app/pages/HelpGuidePage'))
const MigrationAppProcessBoard = lazy(() => import('./migration-app/pages/ClientProcessBoardPage'))
const MigrationAppAiHelpers = lazy(() => import('./migration-app/pages/AiHelpersClubPage'))
const MigrationAppSwitchboard = lazy(() => import('./migration-app/switchboard/SwitchboardPage'))
const AvaSurfaceLayout = lazy(() => import('./ava/surface/SurfaceLayout'))
const AvaSurfacePage = lazy(() => import('./ava/surface/SurfacePage'))
const AmazengaLayout = lazy(() => import('./ava/amazenga/AmazengaLayout'))
const AvaDeskPage = lazy(() => import('./broker/AvaDeskPage'))
const PlatformLayout = lazy(() => import('./platform/PlatformLayout'))
const QueuePage = lazy(() => import('./platform/QueuePage'))
const ReviewPage = lazy(() => import('./platform/ReviewPage'))
const BrokeragesPage = lazy(() => import('./platform/BrokeragesPage'))
const BrokeragePage = lazy(() => import('./platform/BrokeragePage'))
const InvitationsPage = lazy(() => import('./platform/InvitationsPage'))
const BrokerageProfilePage = lazy(() => import('./broker/settings/BrokerageProfilePage'))
const TeamPage = lazy(() => import('./broker/settings/TeamPage'))
const InsurersPage = lazy(() => import('./broker/settings/InsurersPage'))
const ClientBookImportsPage = lazy(() => import('./broker/imports/ClientBookImportsPage'))
const ClientBookImportPage = lazy(() => import('./broker/imports/ClientBookImportPage'))

function DocumentTitle() {
  const { pathname } = useLocation()
  const title = documentTitleFor(pathname)
  const growth = pathname.startsWith('/growth')
  useEffect(() => {
    if (!growth) document.title = title
  }, [title, growth])
  return null
}

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0)
      return
    }
    // Targets on lazy or data-driven pages render after navigation, so wait briefly for them.
    let tries = 0
    const timer = window.setInterval(() => {
      const el = document.getElementById(decodeURIComponent(hash.slice(1)))
      if (el || ++tries > 40) {
        window.clearInterval(timer)
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }, 50)
    return () => window.clearInterval(timer)
  }, [pathname, hash])
  return null
}

function routeIdentity(pathname: string): 'personal' | 'business' | undefined {
  if (pathname.startsWith(DEV_BUSINESS) || pathname.startsWith('/portal/business')) return 'business'
  if (pathname.startsWith('/insurance/') || pathname === '/quote' || pathname.startsWith('/portal')) return 'personal'
  return undefined
}

function PublicLayout() {
  const { pathname } = useLocation()
  const customerPortal =
    pathname === '/my' ||
    pathname.startsWith('/my/') ||
    pathname === '/demo/my' ||
    pathname.startsWith('/demo/my/')
  return (
    <div className="flex min-h-screen flex-col">
      {!customerPortal && (
        <div className="bg-brand-900 px-4 py-1.5 text-center text-xs text-brand-100">
          <strong className="mr-1 rounded bg-gold-300 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-brand-900">Development</strong>
          <Link to={SITE_HOME} className="mr-2 font-semibold text-white underline hover:text-gold-300">
            Go to live site
          </Link>
          <span className="hidden sm:inline">InsureFlow AI demo · synthetic data. </span>
          <Link to={`/updates#${LATEST_UPDATE_HEADLINE.id}`} className="ml-1 font-semibold text-gold-300 hover:text-gold-400">
            What’s new<span className="hidden md:inline">: {LATEST_UPDATE_HEADLINE.title}</span> →
          </Link>
          <span className="mx-2 hidden text-brand-400 md:inline" aria-hidden>
            ·
          </span>
          <Link
            to="/broker/customers/people/4f636b52-b23d-4e06-9860-f29846094e17?rtab=items&view=fintastic&item=Delivery%20van%2004"
            className="ml-1 hidden font-semibold text-gold-300 hover:text-gold-400 md:inline"
          >
            Fleet
          </Link>
          <Link to="/broker/renewals?view=fintastic&focus=r1" className="ml-2 hidden font-semibold text-gold-300 hover:text-gold-400 md:inline">
            Renewals
          </Link>
          <Link to="/broker/quotes/sample-motor?view=fintastic" className="ml-2 hidden font-semibold text-gold-300 hover:text-gold-400 md:inline">
            Quotes
          </Link>
          <Link to="/broker/claims/c1111111-0000-4000-8000-00000000a033?view=fintastic" className="ml-2 hidden font-semibold text-gold-300 hover:text-gold-400 md:inline">
            Claim
          </Link>
          <Link
            to="/broker/customers/people/c0000000-0000-4000-8000-000000000310"
            className="ml-2 hidden font-semibold text-gold-300 hover:text-gold-400 md:inline"
          >
            Record drawer
          </Link>
          <Link
            to="/broker/customers/people/c0000000-0000-4000-8000-000000000310/your-page?view=fintastic&item=Toyota%20Fortuner&panel=1"
            className="ml-2 hidden font-semibold text-gold-300 hover:text-gold-400 lg:inline"
          >
            Inspect
          </Link>
        </div>
      )}
      <Header />
      <main className="flex-1" data-identity={routeIdentity(pathname)}>
        <Suspense fallback={<div className="container-x min-h-[60vh]"><LoadingState /></div>}>
          <Outlet />
        </Suspense>
      </main>
      {!customerPortal && <Footer />}
    </div>
  )
}

function AppLoading() {
  const path = typeof window === 'undefined' ? '' : window.location.pathname
  const workspace = path.startsWith('/broker') || path.startsWith('/platform')
  return (
    <div className="grid min-h-dvh place-items-center bg-mist">
      <LoadingState label={workspace ? 'Loading the workspace…' : 'Loading…'} />
    </div>
  )
}

const STAFF = ['broker', 'manager', 'admin'] as const

/** The former per-module Russ workspaces now open the single workspace in the matching lens, keeping any `?prompt=`. */
function LensRedirect({ lens }: { lens: string }) {
  const { search } = useLocation()
  const q = new URLSearchParams(search)
  q.set('lens', lens)
  return <Navigate to={`/broker/workspace?${q.toString()}`} replace />
}

function DevEnvironment() {
  return (
    <AccessGate area="development">
      <Outlet />
      <DevEnvironmentBadge />
    </AccessGate>
  )
}

/** Keeps old bookmarks working, including their query string and anchor. */
function LegacyRedirect({ to }: { to?: string }) {
  const { pathname, search, hash, state } = useLocation()
  const q = new URLSearchParams(search)
  const next = q.get('next')
  if (next) q.set('next', normaliseNext(next))
  const qs = next ? `?${q.toString()}` : search
  return <Navigate to={`${to ?? fromLegacyMigration(pathname)}${qs}${hash}`} replace state={state} />
}

const systems = (
  <RequireRole roles={['manager', 'admin']} area="Systems">
    <SystemsPage />
  </RequireRole>
)

export default function App() {
  return (
    <Suspense fallback={<AppLoading />}>
      <DocumentTitle />
      <ScrollToTop />
      <Routes>
        {/* Public Ava Growth Radar surfaces — prerendered for SEO; separate from authenticated app */}
        <Route path="/growth" element={<GrowthLayout />}>
          <Route index element={<Navigate to="/growth/b/naledi" replace />} />
          <Route path="b/:slug" element={<GrowthBrokerMicrositePage />} />
          <Route path="cover/:slug" element={<GrowthLandingPage />} />
          <Route path="tools/:slug" element={<GrowthToolPage />} />
        </Route>
        <Route path="/migration/*" element={<LegacyRedirect />} />
        <Route path="/business/industries" element={<LegacyRedirect to={`${DEV_BUSINESS}/industries`} />} />
        <Route path="/business/cover" element={<LegacyRedirect to={`${DEV_BUSINESS}/cover`} />} />
        <Route path="/business/risk-review" element={<LegacyRedirect to={`${DEV_BUSINESS}/risk-review`} />} />
        {/* Live public B-Covered site */}
        <Route path="/" element={<MigrationLayout />}>
          <Route index element={<MigrationHomePage />} />
          <Route path="about-us" element={<MigrationAboutPage />} />
          <Route path="news" element={<MigrationNewsPage />} />
          <Route path="news/:slug" element={<MigrationArticlePage />} />
          <Route path="result/Articles/:slug" element={<MigrationArticlePage />} />
          <Route path="other" element={<MigrationOtherPage />} />
          <Route path="contact-us" element={<MigrationContactPage />} />
          <Route path="pi" element={<MigrationPiPage />} />
          <Route path="terms" element={<MigrationTermsPage />} />
          <Route path="sitemap" element={<MigrationSitemapPage />} />
          <Route path="car-insurance" element={<MigrationProductPage />} />
          <Route path="home-contents-insurance" element={<MigrationProductPage />} />
          <Route path="building-insurance" element={<MigrationProductPage />} />
          <Route path="cartrack" element={<MigrationCartrackPage />} />
          <Route path="/pets/*" element={<PetsApp />} />
          <Route path="business" element={<MigrationBusinessPage />} />
          <Route path="business/fleet" element={<MigrationFleetWorkspacePage />} />
          <Route path="business/risks" element={<MigrationBusinessRisksPage />} />
          <Route path="calculators" element={<CalculatorLibraryPage />} />
          <Route path="sign-in" element={<MigrationSignInPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="account" element={<MigrationAccountPage />}>
            <Route index element={null} />
            <Route path="details" element={null} />
            <Route path="inbox" element={null} />
            <Route path="chats" element={null} />
            <Route path="community" element={null} />
            <Route path="insured-items" element={null} />
            <Route path="calculators" element={null} />
            <Route path="quotes" element={null} />
            <Route path="documents" element={null} />
            <Route path="settings" element={null} />
          </Route>
          <Route
            path="account/mail"
            element={
              <AccessGate area="website_admin">
                <DeskMailPage />
              </AccessGate>
            }
          />
          <Route
            path="account/profile-ops"
            element={
              <AccessGate area="website_admin">
                <ProfileOpsPage />
              </AccessGate>
            }
          />
          <Route
            path="account/access"
            element={
              <AccessGate area="access_admin">
                <MigrationAccessPage />
              </AccessGate>
            }
          />
          <Route
            path="account/systems"
            element={
              <AccessGate area="mcp" label="Systems">
                <MigrationSystemsPage />
              </AccessGate>
            }
          />
          <Route
            path="account/website"
            element={
              <AccessGate area="website_admin">
                <MigrationWebsiteAdminPage />
              </AccessGate>
            }
          />
          <Route path="*" element={<MigrationNotFoundPage />} />
        </Route>
        {/* Ava: Chat → Quotes (QE) → Work desk */}
        <Route path="/ava" element={<MigrationAvaLayout />}>
          <Route index element={<MigrationAvaChatPage />} />
          <Route path="quotes" element={<MigrationAvaQuotesPage />} />
          <Route path="desk" element={<MigrationAvaWorkspacePage />} />
          <Route path="desk/:threadId" element={<MigrationAvaWorkspacePage />} />
          <Route path="mail" element={<MigrationAvaMailPage />} />
        </Route>
        <Route
          path="/mcp"
          element={
            <AccessGate area="mcp">
              <MigrationAvaLayout />
            </AccessGate>
          }
        >
          <Route index element={<MigrationMcpPage />} />
        </Route>
        {/* My App — Universal Operations shell */}
        <Route path="/app" element={<MigrationAppLayout />}>
          <Route index element={<MigrationAppHome />} />
          <Route path="my-day" element={<MigrationAppMyDay />} />
          <Route path="switchboard" element={<MigrationAppSwitchboard />} />
          <Route path="ava" element={<MigrationAppAva />} />
          <Route path="collections" element={<MigrationAppCollections />} />
          <Route path="collections/:id" element={<MigrationAppCollectionDetail />} />
          <Route path="processes" element={<MigrationAppProcesses />} />
          <Route path="processes/:jobId" element={<MigrationAppProcessDetail />} />
          <Route path="items/:entityType/:id" element={<MigrationAppItem />} />
          <Route path="concierge" element={<MigrationAppConcierge />} />
          <Route path="journeys" element={<MigrationAppJourneys />} />
          <Route path="demos" element={<MigrationAppDemos />} />
          <Route path="demos/call-me-back" element={<MigrationAppCallMeBack />} />
          <Route path="demos/my-vehicles" element={<MigrationAppMyVehicles />} />
          <Route path="help" element={<MigrationAppHelp />} />
          <Route path="process-board" element={<MigrationAppProcessBoard />} />
          <Route path="ai-helpers" element={<MigrationAppAiHelpers />} />
          <Route path="ai-helpers/:characterKey" element={<MigrationAppAiHelpers />} />
        </Route>
        {/* Development environment — the former InsureFlow demo, limited to access roles */}
        <Route element={<DevEnvironment />}>
        {/* Ava Surface — independent experimental adaptive workspace */}
        <Route path="/ava/surface" element={<AvaSurfaceLayout />}>
          <Route index element={<AvaSurfacePage />} />
        </Route>
        <Route path="/ava/amazenga" element={<AmazengaLayout />} />
        <Route element={<PublicLayout />}>
          <Route path="/dev" element={<HomePage />} />
          <Route path="/insurance/:slug" element={<ProductPage />} />
          <Route path="/assist" element={<AssistPage />} />
          <Route path="/quote" element={<QuotePage />} />
          <Route path="/claims" element={<Navigate to="/my?tab=claims" replace />} />
          <Route path="/claims/demo" element={<ClaimsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/demo" element={<DemoStudioPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="/legal" element={<LegalPage />} />
          <Route path="/dev/sign-in" element={<SignInPage />} />
          <Route path="/dev/forgot-password" element={<ForgotPasswordPage />} />
          <Route
            element={
              <RequireRole roles={['customer', 'broker', 'manager', 'admin']} area="My Page">
                <CustomerLayout />
              </RequireRole>
            }
          >
            <Route path="/my" element={<MyAreaPage />} />
            <Route path="/my/business" element={<MyBusinessPage />} />
            <Route path="/my/business/risk-profile" element={<PortalRiskProfilePage />} />
            <Route path="/my/quotes" element={<MyQuotesPage />} />
            <Route path="/my/claims" element={<MyClaimsPage />} />
            <Route path="/my/claims/new" element={<CustomerReportIncidentPage />} />
            <Route path="/my/concierge" element={<ConciergeHomePage />} />
            <Route path="/my/concierge/new" element={<ConciergeNewRequestPage />} />
            <Route path="/my/concierge/requests/:requestId" element={<ConciergeRequestPage />} />
            <Route path="/demo/my" element={<MyAreaPage />} />
            <Route path="/demo/my/business" element={<MyBusinessPage />} />
            <Route path="/demo/my/business/risk-profile" element={<PortalRiskProfilePage />} />
            <Route path="/demo/my/quotes" element={<MyQuotesPage />} />
            <Route path="/demo/my/claims" element={<MyClaimsPage />} />
            <Route path="/demo/my/claims/new" element={<CustomerReportIncidentPage />} />
            <Route path="/demo/my/concierge" element={<ConciergeHomePage />} />
            <Route path="/demo/my/concierge/new" element={<ConciergeNewRequestPage />} />
            <Route path="/demo/my/concierge/requests/:requestId" element={<ConciergeRequestPage />} />
          </Route>
          <Route
            path="/partner/concierge"
            element={
              <RequireRole roles={['insurer_partner']} area="Insurer Concierge desk">
                <PartnerConciergeQueuePage />
              </RequireRole>
            }
          />
          <Route
            path="/partner/concierge/:requestId"
            element={
              <RequireRole roles={['insurer_partner']} area="Insurer Concierge desk">
                <PartnerConciergeRequestPage />
              </RequireRole>
            }
          />
          <Route path="/brokers/join" element={<JoinPage />} />
          <Route path="/brokers/signup" element={<BrokerSignUpPage />} />
          <Route path="/brokers/invite" element={<InviteHelpPage />} />
          <Route path="/brokers/invite/:token" element={<InvitePage />} />
          <Route path="/team/join/:token" element={<TeamJoinPage />} />
          <Route path="/r/:code" element={<ReferralEnquiryPage />} />
          <Route path="/enquire" element={<ReferralEnquiryPage />} />
          <Route path="/invite/c/:token" element={<CustomerInvitePage />} />
          <Route path="/p/:slug/tracking" element={<PartnerTrackingPage />} />
          <Route path="/partners/tracking" element={<PartnerTrackingPage />} />
          <Route path="/outlet" element={<OutletPortalPage />} />
          <Route path="/outlet/join/:token" element={<OutletJoinPage />} />
          <Route path="/dev/business" element={<BusinessHomePage />} />
          <Route path="/dev/business/industries" element={<BusinessIndustriesPage />} />
          <Route path="/dev/business/cover" element={<BusinessCoverPage />} />
          <Route path="/dev/business/risk-review" element={<BusinessRiskReviewPage />} />
          <Route path="/portal/business" element={<Navigate to="/my/business" replace />} />
          <Route path="/portal/business/risk-profile" element={<Navigate to="/my/business/risk-profile" replace />} />
          <Route path="/portal" element={<Navigate to="/my" replace />} />
          <Route
            path="/portal/life"
            element={
              <RequireRole roles={['customer']} area="The customer portal">
                <PortalLifePage />
              </RequireRole>
            }
          />
          <Route
            path="/portal/employer"
            element={
              <RequireRole roles={['customer']} area="The employer portal">
                <PortalEmployerPage />
              </RequireRole>
            }
          />
          <Route
            path="/portal/cell"
            element={
              <RequireRole roles={['customer']} area="The cell owner portal">
                <PortalCellPage />
              </RequireRole>
            }
          />
          <Route
            path="/portal/proposals/:quoteId"
            element={
              <RequireRole roles={['customer']} area="The customer portal">
                <PortalProposalPage />
              </RequireRole>
            }
          />
          <Route path="/dev/*" element={<NotFound />} />
          <Route path="/my/*" element={<NotFound />} />
        </Route>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/onboarding/:section" element={<OnboardingPage />} />
        <Route path="/platform" element={<PlatformLayout />}>
          <Route index element={<Navigate to="/platform/onboarding" replace />} />
          <Route path="/platform/onboarding" element={<QueuePage />} />
          <Route path="/platform/onboarding/:applicationId" element={<ReviewPage />} />
          <Route path="/platform/brokerages" element={<BrokeragesPage />} />
          <Route path="/platform/brokerages/:organisationId" element={<BrokeragePage />} />
          <Route path="/platform/invitations" element={<InvitationsPage />} />
        </Route>
        <Route
          path="/broker"
          element={
            <RequireRole roles={[...STAFF]} area="The broker workspace">
              <BrokerLayout />
            </RequireRole>
          }
        >
          <Route index element={<Navigate to="customers" replace />} />
          <Route path="overview" element={<OverviewPage />} />
          <Route path="workspace" element={<WorkspacePage />} />
          <Route path="ava-desk" element={<AvaDeskPage />} />
          <Route path="workboard" element={<WorkboardPage />} />
          <Route path="admin" element={<AdminWorkboardPage />} />
          <Route path="admin/records" element={<AdminRecordsPage />} />
          <Route path="admin/activity" element={<AdminActivityPage />} />
          <Route path="admin/design-system" element={<DesignSystemPage />} />
          <Route path="customers" element={<CustomerAreaPage />} />
          <Route path="customers/people/:personId/your-page" element={<YourPagePreviewPage />} />
          <Route path="customers/people/:personId" element={<CustomerAreaPage />} />
          <Route path="customers/businesses/:profileId/business-page" element={<BusinessPagePreviewPage />} />
          <Route path="customers/businesses/:profileId" element={<CustomerAreaPage />} />
          <Route path="book" element={<BookPage />} />
          <Route path="book/clients/:personId" element={<BookPage />} />
          <Route path="routes" element={<RoutesPage />} />
          <Route path="routes/runs/:runId" element={<RouteGuidePage />} />
          <Route path="franchise" element={<FranchisePage />} />
          <Route path="leads" element={<LeadsPage />} />
          <Route path="leads/:leadId" element={<LeadsPage />} />
          <Route path="growth-radar" element={<GrowthRadarPage />} />
          <Route path="growth-connections" element={<GrowthConnectionsPage />} />
          <Route path="lead-intelligence" element={<LeadIntelligencePage />} />
          <Route path="quotes/sample-motor" element={<SampleMotorQuotePage />} />
          <Route path="quotes/:quoteId" element={<BrokerQuotePage />} />
          <Route path="approvals" element={<ApprovalsPage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/:jobId" element={<JobDetailPage />} />
          <Route path="commercial" element={<LensRedirect lens="commercial" />} />
          <Route path="personal" element={<PersonalLinesPage />} />
          <Route path="personal/policies/:policyId" element={<ShortTermPolicyPage />} />
          <Route path="policies" element={<PoliciesQueuePage />} />
          <Route path="policies/requests/new" element={<VehicleReplacementFormPage />} />
          <Route path="policies/requests/:requestId" element={<ServiceRequestDetailPage />} />
          <Route path="renewals" element={<RenewalsPage />} />
          <Route path="concierge" element={<ConciergeQueuePage />} />
          <Route path="concierge/providers" element={<ServiceProvidersPage />} />
          <Route path="concierge/providers/:providerId" element={<ServiceProvidersPage />} />
          <Route path="concierge/:requestId" element={<ConciergeRequestDetailPage />} />
          <Route path="policies/:policyId" element={<PolicyDetailPage />} />
          <Route path="claims" element={<ClaimsQueuePage />} />
          <Route path="claims/new" element={<ReportIncidentFormPage />} />
          <Route path="claims/:claimId" element={<ClaimDetailPage />} />
          <Route path="accounts/:accountId" element={<AccountPage />} />
          <Route path="commercial/cover" element={<CoverPage />} />
          <Route path="commercial/clients" element={<ClientsPage />} />
          <Route path="commercial/clients/:profileId" element={<ClientDetailPage />} />
          <Route path="commercial/risk-twins" element={<RiskTwinsPage />} />
          <Route path="commercial/risk-twins/:profileId" element={<TwinWorkspacePage />} />
          <Route path="commercial/assessments/:assessmentId/report" element={<AssessmentReportPage />} />
          <Route path="commercial/submissions" element={<SubmissionsPage />} />
          <Route path="commercial/submissions/:submissionId" element={<SubmissionPage />} />
          <Route path="life" element={<LensRedirect lens="life" />} />
          <Route path="people" element={<PeoplePage />} />
          <Route path="people/:personId" element={<PersonPage />} />
          <Route path="life/policies" element={<TabbedHub hub={LIFE_POLICIES_HUB}><PoliciesPage /></TabbedHub>} />
          <Route path="life/policies/:policyId" element={<PolicyPage />} />
          <Route path="life/advice/:roaId" element={<AdvicePage />} />
          <Route path="life/servicing" element={<TabbedHub hub={LIFE_POLICIES_HUB}><ServicingPage /></TabbedHub>} />
          <Route path="controls" element={<LensRedirect lens="controls" />} />
          <Route path="controls/imports" element={<TabbedHub hub={CONTROLS_HUB}><ImportsPage /></TabbedHub>} />
          <Route path="controls/imports/:batchId" element={<ImportPage />} />
          <Route path="controls/reconciliations" element={<TabbedHub hub={CONTROLS_HUB}><ReconciliationsPage /></TabbedHub>} />
          <Route path="controls/reconciliations/:runId" element={<ReconciliationPage />} />
          <Route path="controls/exceptions" element={<TabbedHub hub={CONTROLS_HUB}><ExceptionsPage /></TabbedHub>} />
          <Route path="benefits/employers" element={<EmployersPage />} />
          <Route path="benefits/employers/:customerId" element={<EmployerPage />} />
          <Route path="funds" element={<FundsPage />} />
          <Route path="funds/:fundId" element={<FundPage />} />
          <Route path="investments" element={<InvestmentsPage />} />
          <Route path="investments/:portfolioId" element={<PortfolioPage />} />
          <Route path="transfers" element={<TransfersPage />} />
          <Route path="transfers/:transferId" element={<TransferPage />} />
          <Route path="cells" element={<CellsPage />} />
          <Route path="cells/:cellId" element={<CellPage />} />
          <Route path="governance" element={<GovernancePage />} />
          <Route path="governance/packs/:packId" element={<PackPage />} />
          <Route path="investigations" element={<InvestigationsPage />} />
          <Route path="investigations/:investigationId" element={<InvestigationPage />} />
          <Route path="executive" element={<RequireRole roles={['manager', 'admin']} area="The executive dashboard"><ExecutivePage /></RequireRole>} />
          <Route path="financials" element={<RequireRole roles={['manager', 'admin', 'broker']} area="Broker financials"><BrokerFinancialsPage /></RequireRole>} />
          <Route path="compliance" element={<CompliancePage />} />
          <Route path="settings/profile" element={<TabbedHub hub={SETTINGS_HUB}><BrokerageProfilePage /></TabbedHub>} />
          <Route path="settings/team" element={<TabbedHub hub={SETTINGS_HUB}><TeamPage /></TabbedHub>} />
          <Route path="settings/insurers" element={<TabbedHub hub={SETTINGS_HUB}><InsurersPage /></TabbedHub>} />
          <Route path="settings/commission-scales" element={<TabbedHub hub={SETTINGS_HUB}><CommissionScalesPage /></TabbedHub>} />
          <Route path="imports/client-book" element={<TabbedHub hub={SETTINGS_HUB}><ClientBookImportsPage /></TabbedHub>} />
          <Route path="imports/client-book/:batchId" element={<ClientBookImportPage />} />
          <Route path="systems" element={systems} />
          <Route path="systems/database" element={systems} />
          <Route path="systems/frontend" element={systems} />
          <Route path="systems/backend" element={systems} />
          <Route path="systems/integrations" element={systems} />
          <Route path="systems/agents" element={systems} />
          <Route path="systems/workflows" element={systems} />
          <Route path="systems/audit" element={systems} />
          <Route path="*" element={<NotFound />} />
        </Route>
        </Route>
      </Routes>
    </Suspense>
  )
}
