import { StrictMode, lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import { ToastProvider, ConfirmProvider, PageLoader } from './components/ui';
import { SessionProvider, useSession } from './lib/session';
import Shell from './components/Shell';
import Login from './pages/Login';
import { MfaRequired } from './components/TwoFactor';
import { registerSw } from './lib/push';
import { BrandTheme } from './lib/brand';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Pipeline = lazy(() => import('./pages/Pipeline'));
const LoanDetail = lazy(() => import('./pages/LoanDetail'));
const PreapprovalLetter = lazy(() => import('./pages/PreapprovalLetter'));
const SignatureCertificate = lazy(() => import('./pages/SignatureCertificate'));
const PartnerReport = lazy(() => import('./pages/PartnerReport'));
const PublicCalculator = lazy(() => import('./public/PublicCalculator'));
const Contacts = lazy(() => import('./pages/Contacts'));
const ContactDetail = lazy(() => import('./pages/ContactDetail'));
const Partners = lazy(() => import('./pages/Partners'));
const PartnerDetail = lazy(() => import('./pages/PartnerDetail'));
const Tasks = lazy(() => import('./pages/Tasks'));
const Reports = lazy(() => import('./pages/Reports'));
const Calculators = lazy(() => import('./pages/Calculators'));
const ClientLinks = lazy(() => import('./pages/ClientLinks'));
const Inbox = lazy(() => import('./pages/Inbox'));
const Settings = lazy(() => import('./pages/Settings'));
const Portal = lazy(() => import('./public/Portal'));
const PartnerPortal = lazy(() => import('./public/PartnerPortal'));
const PartnerFlyer = lazy(() => import('./public/PartnerFlyer'));
const Apply = lazy(() => import('./public/Apply'));
const Funnel = lazy(() => import('./public/Funnel'));
const Agendar = lazy(() => import('./public/Agendar'));
const Funnels = lazy(() => import('./pages/Funnels'));
const PanelApp = lazy(() => import('./panel/PanelApp'));
const ResetPassword = lazy(() => import('./public/ResetPassword'));
const Growth = lazy(() => import('./pages/Growth'));
const Flyer = lazy(() => import('./pages/Flyer'));
const Guide = lazy(() => import('./public/Guide'));
const RateAlert = lazy(() => import('./public/RateAlert'));
const DocsChecklist = lazy(() => import('./public/Tools').then((m) => ({ default: m.DocsChecklist })));
const RentOrBuy = lazy(() => import('./public/Tools').then((m) => ({ default: m.RentOrBuy })));
const DownPaymentHelp = lazy(() => import('./public/Tools').then((m) => ({ default: m.DownPaymentHelp })));
const EquityCalc = lazy(() => import('./public/Tools').then((m) => ({ default: m.EquityCalc })));
const CreditCalc = lazy(() => import('./public/Tools').then((m) => ({ default: m.CreditCalc })));
const ClosingCosts = lazy(() => import('./public/Tools').then((m) => ({ default: m.ClosingCosts })));
const SelfEmployed = lazy(() => import('./public/Tools').then((m) => ({ default: m.SelfEmployed })));
const BusinessCard = lazy(() => import('./public/Tools').then((m) => ({ default: m.BusinessCard })));
const ToolsIndex = lazy(() => import('./public/Tools').then((m) => ({ default: m.ToolsIndex })));
const Referral = lazy(() => import('./public/Referral'));
const Control = lazy(() => import('./pages/Control'));
const Agenda = lazy(() => import('./pages/Agenda'));
const PipelineSettings = lazy(() => import('./pages/PipelineSettings'));
const Nps = lazy(() => import('./public/Nps'));
const OpenHousePage = lazy(() => import('./public/RealtorKit'));
const OpenHousePoster = lazy(() => import('./public/RealtorKit').then((m) => ({ default: m.OpenHousePoster })));
const OfferLetterPage = lazy(() => import('./public/RealtorKit').then((m) => ({ default: m.OfferLetterPage })));
const OfferLetters = lazy(() => import('./pages/OfferLetters'));
const Social = lazy(() => import('./pages/Social'));
const Analyzer = lazy(() => import('./public/Analyzer'));
const AnalyzerReport = lazy(() => import('./public/Analyzer').then((m) => ({ default: m.AnalyzerReport })));

function NoCrmAccess() {
  const { logout } = useSession();
  return (
    <div className="flex min-h-full items-center justify-center p-6">
      <div className="max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-stone-200">
        <h1 className="text-xl font-extrabold">Este usuario no tiene acceso al CRM</h1>
        <p className="mt-2 text-sm text-stone-500">La página web se administra en su propio panel, con su propio usuario y contraseña.</p>
        <button onClick={logout} className="mt-6 rounded-lg bg-ink-950 px-4 py-2 text-sm font-semibold text-white">Cerrar sesión</button>
      </div>
    </div>
  );
}

const qc = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 15e3 } } });

function Staff() {
  const { user, loading } = useSession();
  if (loading) return <PageLoader />;
  if (!user) return <Login />;
  // The website panel (/web/panel) has its own users; old "web" CRM users no longer enter the CRM.
  if (user.role === 'web') return <NoCrmAccess />;
  if (user.mfa_setup_required) return <MfaRequired />;
  return (
    <Shell>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="/pipelines/ajustes" element={<PipelineSettings />} />
          <Route path="/agenda" element={<Agenda />} />
          <Route path="/control" element={<Control />} />
          <Route path="/loans/:id" element={<LoanDetail />} />
          <Route path="/loans/:id/letter" element={<PreapprovalLetter />} />
          <Route path="/signatures/:id" element={<SignatureCertificate />} />
          <Route path="/partners/:id/report" element={<PartnerReport />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactDetail />} />
          <Route path="/partners" element={<Partners />} />
          <Route path="/partners/:id" element={<PartnerDetail />} />
          <Route path="/tasks" element={<Tasks />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/calculators" element={<Calculators />} />
          <Route path="/links" element={<ClientLinks />} />
          <Route path="/inbox" element={<Inbox />} />
          <Route path="/funnels" element={<Funnels />} />
          <Route path="/crecimiento" element={<Growth />} />
          <Route path="/cartas" element={<OfferLetters />} />
          <Route path="/redes" element={<Social />} />
          <Route path="/partners/:id/flyer" element={<Flyer />} />
          <Route path="/settings/*" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </Shell>
  );
}

registerSw();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <BrandTheme />
      <ToastProvider>
        <ConfirmProvider>
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/p/:token" element={<Portal />} />
                <Route path="/r/:token" element={<PartnerPortal />} />
                <Route path="/r/:token/flyer" element={<PartnerFlyer />} />
                <Route path="/apply" element={<Apply />} />
                <Route path="/f/:slug" element={<Funnel />} />
                <Route path="/calculadora" element={<PublicCalculator />} />
                <Route path="/agendar" element={<Agendar />} />
                <Route path="/guia" element={<Guide />} />
                <Route path="/guia/:slug" element={<Guide />} />
                <Route path="/alerta-tasa" element={<RateAlert />} />
                <Route path="/documentos" element={<DocsChecklist />} />
                <Route path="/rentar-o-comprar" element={<RentOrBuy />} />
                <Route path="/ayudas-inicial" element={<DownPaymentHelp />} />
                <Route path="/equity" element={<EquityCalc />} />
                <Route path="/credito" element={<CreditCalc />} />
                <Route path="/costos-cierre" element={<ClosingCosts />} />
                <Route path="/self-employed" element={<SelfEmployed />} />
                <Route path="/tarjeta" element={<BusinessCard />} />
                <Route path="/herramientas" element={<ToolsIndex />} />
                <Route path="/ref/:code" element={<Referral />} />
                <Route path="/encuesta/:ref" element={<Nps />} />
                <Route path="/analizador" element={<Analyzer />} />
                <Route path="/oh/:code" element={<OpenHousePage />} />
                <Route path="/r/:token/oh/:code" element={<OpenHousePoster />} />
                <Route path="/carta/:token" element={<OfferLetterPage />} />
                <Route path="/analizador/r/:token" element={<AnalyzerReport />} />
                <Route path="/restablecer" element={<ResetPassword kind="crm" />} />
                <Route path="/web/panel/restablecer" element={<ResetPassword kind="panel" />} />
                <Route path="/web/panel/*" element={<PanelApp />} />
                <Route path="/*" element={<SessionProvider><Staff /></SessionProvider>} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>
  </StrictMode>,
);
