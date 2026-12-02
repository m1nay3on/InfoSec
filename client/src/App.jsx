import React, { useEffect, useState } from "react";
import { CHECKLIST_ITEMS, RATE_CARD, getChecklistPriority, recommendQuoteItems } from "../../shared/quote-catalog.mjs";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");
const OFFICE_TIME_ZONE = "Asia/Manila";
function getOfficeToday() {
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: OFFICE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function formatQuoteMoney(cents, currency) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
}

function getDefaultValidUntil() {
  const date = new Date(`${getOfficeToday()}T12:00:00+08:00`);
  date.setUTCDate(date.getUTCDate() + 30);
  const dateParts = new Intl.DateTimeFormat("en-CA", {
    timeZone: OFFICE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(dateParts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function isOfficeWeekday(date) {
  return new Date(`${date}T12:00:00+08:00`).getUTCDay() !== 0;
}

function formatOfficeDateTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: OFFICE_TIME_ZONE,
  }).format(new Date(value));
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function normalizeRequest(request) {
  return { ...request, id: request.id || request._id };
}

const STORAGE_KEY = "securestart-admin-token";
const CLIENT_TOKEN_KEY = "securestart-client-token";
const CLIENT_PROFILE_KEY = "securestart-client-profile";

function readClientAccount() {
  const token = window.sessionStorage.getItem(CLIENT_TOKEN_KEY);
  const profile = window.sessionStorage.getItem(CLIENT_PROFILE_KEY);
  if (!token || !profile) return null;

  try {
    const client = JSON.parse(profile);
    if (!client.id || !client.name || !client.email) throw new Error("Saved client profile is incomplete.");
    return { token, client };
  } catch (error) {
    console.error("Could not restore the saved client session:", error);
    window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
    window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
    return null;
  }
}

const services = [
  {
    number: "01",
    icon: "shield",
    title: "Security assessment",
    description:
      "Know where you stand. We review your tools, access, and everyday habits, then make the next steps easy to understand.",
  },
  {
    number: "02",
    icon: "people",
    title: "Team awareness",
    description:
      "Give your people practical ways to spot suspicious messages, protect accounts, and stay safer at work.",
  },
  {
    number: "03",
    icon: "lightning",
    title: "Incident readiness",
    description:
      "Prepare a calm, clear response plan before you need one, so everyone knows what to do when it matters.",
  },
];

function Icon({ name, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  const paths = {
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    close: <><path d="m18 6-12 12" /><path d="m6 6 12 12" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    people: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></>,
    lightning: <path d="m13 2-3 9h8L9 22l3-9H4L13 2Z" />,
    lock: <><rect x="4" y="11" width="16" height="11" rx="2" /><path d="M8 11V7a4 4 0 1 1 8 0v4" /></>,
    clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
    chart: <><path d="M3 3v18h18" /><path d="m19 9-5 5-4-4-5 5" /></>,
    plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
    quote: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h8" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" /></>,
  };

  return <svg {...common}>{paths[name] || paths.shield}</svg>;
}

function App() {
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [clientRequests, setClientRequests] = useState([]);
  const [loadingClientRequests, setLoadingClientRequests] = useState(false);
  const [clientQuotes, setClientQuotes] = useState([]);
  const [loadingClientQuotes, setLoadingClientQuotes] = useState(false);
  const [adminToken, setAdminToken] = useState(() => window.sessionStorage.getItem(STORAGE_KEY) || "");
  const [clientAccount, setClientAccount] = useState(readClientAccount);
  const [route, setRoute] = useState(() => {
    let path = window.location.pathname;
    if (path === "/how-it-works" || path === "/about") {
      window.history.replaceState({}, "", "/services");
      path = "/services";
    }
    if (path === "/requests" && !window.sessionStorage.getItem(STORAGE_KEY)) {
      window.history.replaceState({}, "", "/login");
      return "/login";
    }
    if (path === "/my-requests" && !window.sessionStorage.getItem(CLIENT_TOKEN_KEY)) {
      window.history.replaceState({}, "", "/login");
      return "/login";
    }
    if (path === "/my-quotes") {
      path = window.sessionStorage.getItem(CLIENT_TOKEN_KEY) ? "/account" : "/login";
      window.history.replaceState({}, "", path);
    }
    return path;
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [quoteRequest, setQuoteRequest] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function handlePopState() {
      if (window.location.pathname === "/how-it-works" || window.location.pathname === "/about") {
        window.history.replaceState({}, "", "/services");
        setRoute("/services");
      } else if (window.location.pathname === "/requests" && !window.sessionStorage.getItem(STORAGE_KEY)) {
        window.history.replaceState({}, "", "/login");
        setRoute("/login");
      } else if (window.location.pathname === "/my-requests" && !window.sessionStorage.getItem(CLIENT_TOKEN_KEY)) {
        window.history.replaceState({}, "", "/login");
        setRoute("/login");
      } else if (window.location.pathname === "/my-quotes") {
        const destination = window.sessionStorage.getItem(CLIENT_TOKEN_KEY) ? "/account" : "/login";
        window.history.replaceState({}, "", destination);
        setRoute(destination);
      } else {
        setRoute(window.location.pathname);
      }
      setMobileMenuOpen(false);
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const pageTitles = {
      "/": "Home",
      "/services": "About and services",
      "/about": "About and services",
      "/requests": "Request inbox",
      "/my-requests": "My requests",
      "/login": "Sign in",
      "/account": "Your account",
    };
    document.title = `${pageTitles[route] || "Page not found"} | SecureStart`;
  }, [route]);

  useEffect(() => {
    async function fetchRequests() {
      setLoadingRequests(true);
      try {
        const data = await apiFetch("/requests", {
          headers: { Authorization: `Bearer ${adminToken}` },
        });
        setRequests((data.requests || []).map(normalizeRequest));
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          window.sessionStorage.removeItem(STORAGE_KEY);
          setAdminToken("");
        }
        setNotice(error.message);
      } finally {
        setLoadingRequests(false);
      }
    }

    if (adminToken) fetchRequests();
    else setRequests([]);
  }, [adminToken]);

  useEffect(() => {
    let active = true;
    async function fetchClientRequests() {
      setLoadingClientRequests(true);
      const token = clientAccount.token;
      try {
        const data = await apiFetch("/requests/mine", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!active) return;
        setClientRequests((data.requests || []).map(normalizeRequest));
      } catch (error) {
        if (!active) return;
        if (error.status === 401 || error.status === 403) {
          window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
          window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
          setClientAccount((current) => current?.token === token ? null : current);
        }
        setNotice(error.message);
      } finally {
        if (active) setLoadingClientRequests(false);
      }
    }

    if (clientAccount?.token) fetchClientRequests();
    else {
      setClientRequests([]);
      setLoadingClientRequests(false);
    }
    return () => { active = false; };
  }, [clientAccount?.token]);

  useEffect(() => {
    let active = true;
    async function fetchClientQuotes() {
      setLoadingClientQuotes(true);
      const token = clientAccount.token;
      try {
        const data = await apiFetch("/quotes/mine", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (active) setClientQuotes(data.quotes || []);
      } catch (error) {
        if (!active) return;
        if (error.status === 401 || error.status === 403) {
          window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
          window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
          setClientAccount((current) => current?.token === token ? null : current);
        }
        setNotice(error.message);
      } finally {
        if (active) setLoadingClientQuotes(false);
      }
    }

    if (clientAccount?.token) fetchClientQuotes();
    else {
      setClientQuotes([]);
      setLoadingClientQuotes(false);
    }
    return () => { active = false; };
  }, [clientAccount?.token]);

  useEffect(() => {
    if ((route === "/requests" && !adminToken) ||
      (route === "/my-requests" && !clientAccount)) {
      navigateTo("/login");
    }
  }, [route, adminToken, clientAccount]);

  useEffect(() => {
    if (!clientAccount?.token) return undefined;
    let active = true;
    const token = clientAccount.token;

    apiFetch("/auth/client/me", {
      headers: { Authorization: `Bearer ${token}` },
    }).then(({ client }) => {
      if (!active) return;
      window.sessionStorage.setItem(CLIENT_PROFILE_KEY, JSON.stringify(client));
      setClientAccount((current) => current?.token === token ? { token, client } : current);
    }).catch((error) => {
      if (!active) return;
      window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
      window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
      setClientAccount((current) => current?.token === token ? null : current);
      setNotice(error.message);
    });

    return () => { active = false; };
  }, [clientAccount?.token]);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function openForm(request = null) {
    if (!adminToken && !clientAccount) {
      navigateTo("/login");
      return;
    }
    setEditingRequest(request);
    setFormOpen(true);
    setMobileMenuOpen(false);
  }

  async function saveRequest(values) {
    try {
      if (editingRequest) {
        if (!adminToken) throw new Error("Sign in before editing requests.");
        const data = await apiFetch(`/requests/${editingRequest.id}`, {
          method: "PATCH",
          headers: { Authorization: `Bearer ${adminToken}` },
          body: JSON.stringify(values),
        });
        const updated = normalizeRequest(data.request);
        setRequests((current) => current.map((request) => request.id === updated.id
          ? { ...updated, latestQuote: request.latestQuote }
          : request));
        setNotice("Request updated.");
      } else {
        let data;
        if (clientAccount) {
          data = await apiFetch("/requests/client", {
            method: "POST",
            headers: { Authorization: `Bearer ${clientAccount.token}` },
            body: JSON.stringify(values),
          });
        } else {
          data = await apiFetch("/requests", {
            method: "POST",
            body: JSON.stringify(values),
          });
        }
        if (clientAccount) {
          setClientRequests((current) => [
            { ...normalizeRequest(data.request), appointments: [data.appointment] },
            ...current,
          ]);
          const delivery = data.emailDelivery || { client: "not_configured", admin: "not_configured" };
          const emailProblems = Object.entries(delivery)
            .filter(([, status]) => status !== "sent")
            .map(([audience, status]) => status === "not_configured"
              ? `${audience} email is not configured`
              : `${audience} email could not be sent`);
          setNotice(emailProblems.length
            ? `Your appointment is confirmed, but ${emailProblems.join(" and ")}.`
            : "Your appointment is confirmed. Confirmation emails were sent to you and SecureStart.");
        } else {
          setRequests((current) => [normalizeRequest(data.request), ...current]);
          setNotice("Thanks! Your request has been received.");
        }
      }
      setFormOpen(false);
      setEditingRequest(null);
    } catch (error) {
      setNotice(error.message);
      throw error;
    }
  }

  async function updateStatus(id, status) {
    try {
      const data = await apiFetch(`/requests/${id}`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status }),
      });
      const updated = normalizeRequest(data.request);
      setRequests((current) => current.map((request) => request.id === id
        ? { ...updated, latestQuote: request.latestQuote }
        : request));
      setNotice("Request status updated.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function sendQuote(request, values) {
    try {
      const data = await apiFetch(`/requests/${request.id}/quotes`, {
        method: "POST",
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify(values),
      });
      setRequests((current) => current.map((item) => item.id === request.id
        ? { ...item, latestQuote: data.quote }
        : item));
      setQuoteRequest(null);
      setNotice(`Quote ${data.quote.quoteNumber} was sent to the client's account.`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function respondToQuote(quote, decision) {
    if (!window.confirm(`${decision} quote ${quote.quoteNumber}?`)) return;
    try {
      const data = await apiFetch(`/quotes/${quote.id}/response`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${clientAccount.token}` },
        body: JSON.stringify({ decision }),
      });
      setClientQuotes((current) => current.map((item) => item.id === quote.id
        ? { ...data.quote, requestId: item.requestId }
        : item));
      setNotice(`Quote ${decision.toLowerCase()}.`);
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function downloadQuote(quote) {
    try {
      const { downloadQuotePdf } = await import("./quote-pdf.js");
      await downloadQuotePdf(quote);
    } catch (error) {
      console.error("Could not generate the quote PDF:", error);
      setNotice(error instanceof Error
        ? `Could not download the quote PDF: ${error.message}`
        : "Could not download the quote PDF.");
    }
  }

  async function deleteRequest(id) {
    if (!window.confirm("Delete this consultation request? This cannot be undone.")) return;
    try {
      await apiFetch(`/requests/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      setRequests((current) => current.filter((request) => request.id !== id));
      setNotice("Request deleted.");
    } catch (error) {
      setNotice(error.message);
    }
  }

  async function login(email, password) {
    const data = await apiFetch("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (data.role === "admin") {
      window.sessionStorage.setItem(STORAGE_KEY, data.token);
      window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
      window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
      setClientAccount(null);
      setClientRequests([]);
      setClientQuotes([]);
      setAdminToken(data.token);
      navigateTo("/requests");
      return;
    }
    if (data.role === "client" && data.client) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      setAdminToken("");
      saveClientSession(data);
      navigateTo("/account");
      return;
    }
    throw new Error("The server returned an invalid sign-in response.");
  }

  function navigateTo(destination) {
    let nextDestination = destination;
    if (nextDestination === "/about" || nextDestination === "/how-it-works") {
      nextDestination = "/services";
    }
    if (nextDestination === "/requests" && !(
      adminToken || window.sessionStorage.getItem(STORAGE_KEY)
    )) {
      nextDestination = "/login";
    }
    if (nextDestination === "/my-requests" && !(
      clientAccount || window.sessionStorage.getItem(CLIENT_TOKEN_KEY)
    )) {
      nextDestination = "/login";
    }
    if (nextDestination === "/my-quotes") nextDestination = "/account";
    if (window.location.pathname !== nextDestination) {
      window.history.pushState({}, "", nextDestination);
    }
    setRoute(nextDestination);
    setMobileMenuOpen(false);
    window.scrollTo(0, 0);
  }

  function navigate(event, destination) {
    event.preventDefault();
    navigateTo(destination);
  }

  async function registerClient(values) {
    const data = await apiFetch("/auth/client/register", {
      method: "POST",
      body: JSON.stringify(values),
    });
    window.sessionStorage.removeItem(STORAGE_KEY);
    setAdminToken("");
    saveClientSession(data);
    navigateTo("/account");
  }

  function saveClientSession(data) {
    window.sessionStorage.setItem(CLIENT_TOKEN_KEY, data.token);
    window.sessionStorage.setItem(CLIENT_PROFILE_KEY, JSON.stringify(data.client));
    setClientAccount({ token: data.token, client: data.client });
  }

  function logout() {
    window.sessionStorage.removeItem(STORAGE_KEY);
    setAdminToken("");
    navigateTo("/");
  }

  function logoutClient() {
    window.sessionStorage.removeItem(CLIENT_TOKEN_KEY);
    window.sessionStorage.removeItem(CLIENT_PROFILE_KEY);
    setClientAccount(null);
    setClientRequests([]);
    setClientQuotes([]);
    navigateTo("/");
  }

  const isRequestsPage = route === "/requests";
  const isAuthenticated = Boolean(adminToken || clientAccount);
  const currentPage = {
    "/": <HomePage onOpenForm={() => openForm()} onNavigate={navigate} />,
    "/services": <ServicesPage onOpenForm={() => openForm()} />,
    "/requests": adminToken ? (
      <RequestsPage
        requests={requests}
        onCreate={() => openForm()}
        onEdit={openForm}
        onDelete={deleteRequest}
        onStatusChange={updateStatus}
        onCreateQuote={(request) => setQuoteRequest(request)}
        loading={loadingRequests}
      />
    ) : <main className="not-found-page" aria-live="polite"><p>Redirecting to sign in...</p></main>,
    "/my-requests": clientAccount ? (
      <ClientRequestsPage
        requests={clientRequests}
        quotes={clientQuotes}
        loading={loadingClientRequests}
        loadingQuotes={loadingClientQuotes}
        onCreate={() => openForm()}
        onRespond={respondToQuote}
        onDownload={downloadQuote}
      />
    ) : <main className="not-found-page" aria-live="polite"><p>Redirecting to sign in...</p></main>,
    "/login": (
      <AuthPage
        onLogin={login}
        onClientRegister={async (values) => {
          await registerClient(values);
        }}
      />
    ),
    "/account": clientAccount ? (
      <ClientAccountPage client={clientAccount.client} onLogout={logoutClient} onNavigate={navigate} />
    ) : (
      <main className="not-found-page">
        <h1>Sign in to view your account.</h1>
        <p>Your client account is available after you sign in.</p>
        <a className="button button-green" href="/login" onClick={(event) => navigate(event, "/login")}>Go to sign in <Icon name="arrow" size={17} /></a>
      </main>
    ),
  }[route];

  return (
    <>
      <header className="site-header">
        <div className="nav-wrap">
          <a className="brand" href="/" onClick={(event) => navigate(event, "/")} aria-label="SecureStart home">
            <span className="brand-mark"><Icon name="shield" size={20} /></span>
            <span>secure<span className="brand-light">start</span></span>
          </a>
          <button
            className="mobile-menu-button"
            aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <Icon name={mobileMenuOpen ? "close" : "menu"} />
          </button>
          <nav className={`main-nav ${mobileMenuOpen ? "is-open" : ""}`} aria-label="Main navigation">
            <a href="/services" aria-current={route === "/services" ? "page" : undefined} onClick={(event) => navigate(event, "/services")}>About &amp; services</a>
            {adminToken && <a className="nav-dashboard" href="/requests" aria-current={isRequestsPage ? "page" : undefined} onClick={(event) => navigate(event, "/requests")}>
              Request inbox
            </a>}
            {clientAccount && <a className="nav-dashboard" href="/my-requests" aria-current={route === "/my-requests" ? "page" : undefined} onClick={(event) => navigate(event, "/my-requests")}>
              Requests
            </a>}
            {clientAccount && <a className="nav-auth" href="/account" onClick={(event) => navigate(event, "/account")}>
              My account
            </a>}
            {clientAccount ? (
              <button className="button button-dark nav-cta" onClick={() => openForm()}>
                Get a free consultation <Icon name="arrow" size={17} />
              </button>
            ) : adminToken ? (
              <button className="nav-signout" onClick={logout}>Sign out</button>
            ) : (
              <a className="button button-dark nav-cta" href="/login" onClick={(event) => navigate(event, "/login")}>
                Log in / Sign up <Icon name="arrow" size={17} />
              </a>
            )}
          </nav>
        </div>
      </header>

      {currentPage || <NotFoundPage onNavigate={navigate} />}

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <a className="brand brand-footer" href="/" onClick={(event) => navigate(event, "/")}>
              <span className="brand-mark"><Icon name="shield" size={20} /></span>
              <span>secure<span className="brand-light">start</span></span>
            </a>
            <p>Good security should move your business forward, not slow it down.</p>
          </div>
          <div className="footer-links">
            <span>Explore</span>
            <a href="/services" onClick={(event) => navigate(event, "/services")}>About &amp; services</a>
            {adminToken && <a href="/requests" onClick={(event) => navigate(event, "/requests")}>Request inbox</a>}
            {clientAccount && <a href="/my-requests" onClick={(event) => navigate(event, "/my-requests")}>My requests</a>}
            {!isAuthenticated && <a href="/login" onClick={(event) => navigate(event, "/login")}>Log in / Sign up</a>}
          </div>
          {!adminToken && <div className="footer-contact">
            <span>Have a question?</span>
            <button onClick={() => openForm()}><Icon name="mail" size={16} /> Let&apos;s talk</button>
            <p>Friendly advice, no pressure.</p>
          </div>}
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SecureStart Security</span>
          <span className="footer-note"><Icon name="lock" size={14} /> Thoughtful security, made simple.</span>
        </div>
      </footer>

      {formOpen && (
        <RequestModal
          request={editingRequest}
          client={clientAccount?.client}
          onClose={() => { setFormOpen(false); setEditingRequest(null); }}
          onSave={saveRequest}
        />
      )}
      {quoteRequest && (
        <QuoteModal
          request={quoteRequest}
          onClose={() => setQuoteRequest(null)}
          onSave={(values) => sendQuote(quoteRequest, values)}
        />
      )}
      {notice && <div className="toast" role="status">{notice}</div>}
    </>
  );
}

function HomePage({ onOpenForm, onNavigate }) {
  return (
    <main>
      <section className="hero">
        <div className="hero-inner page-container">
          <div className="hero-copy">
            <h1>Good security.<br />Less worry.</h1>
            <p className="hero-description">
              Practical cybersecurity for growing businesses. Get a clear plan, protect what you&apos;ve built, and get back to doing what you do best.
            </p>
            <div className="hero-actions">
              <button className="button button-green" onClick={onOpenForm}>Let&apos;s make a plan <Icon name="arrow" size={17} /></button>
              <a className="text-link" href="/services" onClick={(event) => onNavigate(event, "/services")}>Explore our services <Icon name="arrow" size={15} /></a>
            </div>
            <div className="hero-proof">
              <div className="avatar-stack" aria-hidden="true">
                <span>J</span><span>M</span><span>A</span><span>+</span>
              </div>
              <div><strong>People-first protection</strong><small>Clear advice, built around you.</small></div>
            </div>
          </div>
          <div className="hero-art" aria-label="Illustration of a protected business workspace">
            <div className="art-glow" />
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-window">
              <div className="window-top"><span /><span /><span /><i>your security, at a glance</i></div>
              <div className="window-body">
                <div className="window-label">Security snapshot</div>
                <div className="window-shield"><Icon name="shield" size={47} /></div>
                <strong className="window-title">You&apos;re in good hands.</strong>
                <p>A few small steps can make a big difference.</p>
                <div className="security-meter"><span /></div>
                <div className="meter-caption"><span>Security basics</span><b>Getting started</b></div>
              </div>
              <div className="window-foot"><Icon name="check" size={15} /> A real person, ready to help</div>
            </div>
          </div>
        </div>
        <div className="hero-bottom page-container">
          <span>Good security is a team effort</span>
          <div className="trust-list"><span><Icon name="check" size={15} /> Plain-English guidance</span><span><Icon name="check" size={15} /> Right-sized for small teams</span><span><Icon name="check" size={15} /> A partner you can call</span></div>
        </div>
      </section>

      <section className="home-cta-section">
        <div className="page-container">
          <div><h2>Not sure where to start?</h2><p>We&apos;ll help you find the right next step for your business.</p></div>
          <button className="button button-green" onClick={onOpenForm}>Talk with our team <Icon name="arrow" size={17} /></button>
        </div>
      </section>
    </main>
  );
}

function ServicesPage({ onOpenForm }) {
  return (
    <main className="page-content">
      <section className="services-section section-pad">
        <div className="page-container">
          <div className="section-heading">
            <div><h1>Less guessing.<br />More confidence.</h1></div>
            <p>Security doesn&apos;t have to be complicated. We meet you where you are and help you take the right next step.</p>
          </div>
          <div className="service-grid">
            {services.map((service) => (
              <article className="service-card" key={service.number}>
                <div className="service-card-top"><span className="service-icon"><Icon name={service.icon} size={22} /></span><span className="service-number">{service.number}</span></div>
                <h2>{service.title}</h2>
                <p>{service.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="approach-section section-pad">
        <div className="approach-inner page-container">
          <div className="approach-copy">
            <h2>Security that<br />starts with listening.</h2>
            <p>Every business is different. That&apos;s why we don&apos;t show up with a one-size-fits-all checklist. We learn how you work, then find the changes that make the most sense for your team.</p>
            <button className="button button-dark" onClick={onOpenForm}>Meet your security partner <Icon name="arrow" size={17} /></button>
          </div>
          <div className="steps-list">
            <div className="step-item"><span className="step-number">01</span><div><h3>Start with a conversation</h3><p>Tell us what your business does and what you&apos;re thinking about.</p></div><span className="step-icon"><Icon name="people" size={21} /></span></div>
            <div className="step-item"><span className="step-number">02</span><div><h3>Get a clear picture</h3><p>We look at the essentials and explain what matters—in plain English.</p></div><span className="step-icon"><Icon name="chart" size={21} /></span></div>
            <div className="step-item"><span className="step-number">03</span><div><h3>Make progress together</h3><p>Leave with a right-sized plan and support for putting it into action.</p></div><span className="step-icon"><Icon name="lightning" size={21} /></span></div>
          </div>
        </div>
      </section>
      <section className="about-section section-pad">
        <div className="page-container">
          <div className="about-inner">
            <div className="about-copy"><h2>Big on care.<br />Small on jargon.</h2></div>
            <p>We believe every business deserves thoughtful security—not just the ones with a full IT department. SecureStart brings experienced guidance and a steady hand to the people building something of their own.</p>
          </div>
          <section className="team-section" aria-labelledby="team-heading">
            <div className="team-heading">
              <h2 id="team-heading">Meet the developers</h2>
              <p>Two people helping bring SecureStart to life.</p>
            </div>
            <div className="team-grid">
              <article className="team-card">
                <div className="team-avatar" aria-hidden="true">01</div>
                <div><h3>Developer name</h3><p>Frontend developer</p><span>Profile coming soon</span></div>
              </article>
              <article className="team-card">
                <div className="team-avatar team-avatar-alt" aria-hidden="true">02</div>
                <div><h3>Developer name</h3><p>Full-stack developer</p><span>Profile coming soon</span></div>
              </article>
            </div>
          </section>
        </div>
      </section>
    </main>
  );
}

function NotFoundPage({ onNavigate }) {
  return (
    <main className="not-found-page">
      <h1>This page took a wrong turn.</h1>
      <p>The page may have moved, but we can get you back on track.</p>
      <a className="button button-green" href="/" onClick={(event) => onNavigate(event, "/")}>Back to home <Icon name="arrow" size={17} /></a>
    </main>
  );
}

function AuthPage({ onLogin, onClientRegister }) {
  const [mode, setMode] = useState("signin");
  const [form, setForm] = useState({ name: "", company: "", email: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isRegistering = mode === "signup";
  const passwordHasNumber = /\d/.test(form.password);
  const passwordHasSymbol = /[\p{P}\p{S}]/u.test(form.password);
  const passwordLongEnough = form.password.length >= 12;
  const passwordWithinByteLimit = new TextEncoder().encode(form.password).length <= 72;
  const passwordIsStrong = passwordLongEnough && passwordHasNumber && passwordHasSymbol && passwordWithinByteLimit;
  const passwordStrength = !form.password
    ? "Not set"
    : !passwordWithinByteLimit
      ? "Too long"
      : passwordIsStrong
        ? "Strong"
        : passwordLongEnough || passwordHasNumber || passwordHasSymbol
          ? "Getting there"
          : "Needs work";
  const passwordStrengthScore = (passwordLongEnough ? 1 : 0) +
    (passwordHasNumber ? 1 : 0) + (passwordHasSymbol ? 1 : 0) +
    (form.password.length >= 16 ? 1 : 0);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (isRegistering && !passwordIsStrong) {
      setError("Use at least 12 characters, including a number and a symbol, and no more than 72 UTF-8 bytes.");
      return;
    }
    if (isRegistering && form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      if (isRegistering) {
        const { confirmPassword, ...registrationFields } = form;
        await onClientRegister(registrationFields);
      } else {
        await onLogin(form.email, form.password);
      }
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-layout">
        <section className="auth-panel">
          <div className="auth-eyebrow"><Icon name="lock" size={15} /> A safer start, together</div>
          <h1>{isRegistering ? "Create your account." : "Welcome back."}</h1>
          <p className="auth-intro">{isRegistering ? "Create a client account to get started with SecureStart." : "Sign in to continue. Administrators will go to the request inbox."}</p>
          <div className="auth-mode">
            <span>{isRegistering ? "Already have an account?" : "New to SecureStart?"}</span>
            <button type="button" onClick={() => { setMode(mode === "signup" ? "signin" : "signup"); setError(""); }}>
              {isRegistering ? "Sign in" : "Create a client account"}
            </button>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegistering && (
              <>
                <label>Full name<input autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required maxLength={100} /></label>
                <label>Company<input autoComplete="organization" value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} required maxLength={100} /></label>
              </>
            )}
            <label>Email address<input type="email" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
            <label>Password<input id="signup-password" type="password" autoComplete={isRegistering ? "new-password" : "current-password"} value={form.password} onChange={(event) => { setError(""); setForm({ ...form, password: event.target.value }); }} required minLength={isRegistering ? 12 : undefined} aria-describedby={isRegistering ? "password-strength-guidance" : undefined} /></label>
            {isRegistering && (
              <div className="auth-password-strength" id="password-strength-guidance">
                <div className="auth-password-strength-heading"><span>Password strength</span><strong>{passwordStrength}</strong></div>
                <progress max="4" value={passwordStrengthScore} aria-label={`Password strength: ${passwordStrength}`} />
                <p>Use at least 12 characters, including a number and a symbol, and no more than 72 UTF-8 bytes.</p>
              </div>
            )}
            {isRegistering && (
              <label>Confirm password<input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(event) => { setError(""); setForm({ ...form, confirmPassword: event.target.value }); }} required aria-describedby="password-match-guidance" /></label>
            )}
            {isRegistering && (
              <p className={`auth-password-match${form.password === form.confirmPassword ? " is-matching" : ""}`} id="password-match-guidance" aria-live="polite">
                {!form.confirmPassword ? "Type your password again to confirm it." : form.password === form.confirmPassword ? "Your passwords match." : "These passwords don’t match yet."}
              </p>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button button-green auth-submit" type="submit" disabled={submitting}>
              {submitting ? "Please wait..." : isRegistering ? "Create client account" : "Sign in"}
              {!submitting && <Icon name="arrow" size={17} />}
            </button>
          </form>
          <p className="auth-security"><Icon name="lock" size={14} /> Your account details are protected.</p>
        </section>
      </div>
    </main>
  );
}

function ClientAccountPage({ client, onLogout, onNavigate }) {
  return (
    <main className="client-account-page">
      <section className="client-account-card">
        <span className="client-account-icon"><Icon name="shield" size={24} /></span>
        <span className="account-tag">Client workspace</span>
        <h1>Welcome, {client.name.split(" ")[0]}.</h1>
        <p>You&apos;re signed in to your SecureStart client account.</p>
        <dl className="client-profile">
          <div><dt>Name</dt><dd>{client.name}</dd></div>
          <div><dt>Company</dt><dd>{client.company}</dd></div>
          <div><dt>Email</dt><dd>{client.email}</dd></div>
        </dl>
        <div className="client-account-actions">
          <a className="button button-green" href="/my-requests" onClick={(event) => onNavigate(event, "/my-requests")}>View my requests <Icon name="arrow" size={17} /></a>
          <button className="text-link" onClick={onLogout}>Sign out</button>
        </div>
      </section>
    </main>
  );
}

function RequestQuoteSummary({ quote, onRespond, onDownload }) {
  return (
    <section className="request-quote-summary" aria-label={`Quote ${quote.quoteNumber}`}>
      <div className="request-quote-topline">
        <div>
          <strong>{quote.quoteNumber}</strong>
          <span>Sent {formatOfficeDateTime(quote.quoteDate)} · Valid until {formatOfficeDateTime(quote.validUntil)}</span>
        </div>
        <span className={`client-request-status status-${quote.status.toLowerCase()}`}>{quote.status}</span>
      </div>
      <p className="request-quote-services">
        {quote.lineItems.length
          ? `${quote.lineItems.slice(0, 3).map(({ service }) => service).join(", ")}${quote.lineItems.length > 3 ? `, and ${quote.lineItems.length - 3} more` : ""}`
          : "No services listed"}
      </p>
      <div className="request-quote-total">
        <span>Phase 1 total</span>
        <strong>{formatQuoteMoney(quote.totalCents, quote.currency)}</strong>
      </div>
      {quote.phase2SubtotalCents > 0 && (
        <p className="request-quote-optional">
          Optional services are available for {formatQuoteMoney(quote.phase2SubtotalCents, quote.currency)}.
        </p>
      )}
      <div className="request-quote-actions">
        <button className="button button-light" type="button" onClick={() => onDownload(quote)}>
          <Icon name="download" size={16} /> Download PDF
        </button>
        {quote.status === "Sent" && (
          <>
            <button className="button button-green" type="button" onClick={() => onRespond(quote, "Accepted")}>Accept quote</button>
            <button className="button button-light" type="button" onClick={() => onRespond(quote, "Declined")}>Decline</button>
          </>
        )}
      </div>
    </section>
  );
}

function ClientRequestsPage({ requests, quotes, loading, loadingQuotes, onCreate, onRespond, onDownload }) {
  const [activeTab, setActiveTab] = useState("booked");
  const requestsByTab = { booked: [], quoted: [], done: [] };

  for (const request of requests) {
    const requestQuotes = quotes
      .filter((quote) => String(quote.requestId) === String(request.id))
      .sort((left, right) => new Date(right.sentAt || right.quoteDate) - new Date(left.sentAt || left.quoteDate));
    const latestQuote = requestQuotes[0];
    const hasScheduledAppointment = request.appointments?.some((appointment) => appointment.status === "Scheduled");
    const hasFinalAppointment = request.appointments?.some((appointment) => (
      ["Completed", "Cancelled", "No-show"].includes(appointment.status)
    ));
    const finalizedRequest = ["Completed", "Done", "Closed", "Finalized"].includes(request.status);

    if (latestQuote?.status === "Sent") {
      requestsByTab.quoted.push(request);
    } else if (hasFinalAppointment && !hasScheduledAppointment || finalizedRequest || ["Accepted", "Declined", "Expired"].includes(latestQuote?.status)) {
      requestsByTab.done.push(request);
    } else {
      requestsByTab.booked.push(request);
    }
  }

  const tabs = [
    { id: "booked", label: "Booked" },
    { id: "quoted", label: "Quoted" },
    { id: "done", label: "Done" },
  ];
  const visibleRequests = requestsByTab[activeTab];

  function handleTabKeyDown(event, index) {
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (index + tabs.length - 1) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    else return;

    event.preventDefault();
    const nextTab = event.currentTarget.parentElement.querySelectorAll('[role="tab"]')[nextIndex];
    nextTab.focus();
    nextTab.click();
  }

  return (
    <main className="client-requests-page">
      <div className="requests-container">
        <div className="dashboard-breadcrumb"><span>My account</span><span>/</span><b>Requests</b></div>
        <div className="dashboard-heading">
          <div><h1>My requests</h1><p>Review your consultation details and appointment schedule.</p></div>
          <button className="button button-green" onClick={onCreate}><Icon name="plus" size={17} /> New request</button>
        </div>
        {loading ? (
          <div className="client-requests-empty">Loading your requests...</div>
        ) : (
          <>
            <div className="client-request-tabs" role="tablist" aria-label="Filter my requests">
              {tabs.map((tab, index) => (
                <button
                  key={tab.id}
                  id={`my-requests-tab-${tab.id}`}
                  className="client-request-tab"
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  aria-controls="my-requests-tab-panel"
                  aria-label={`${tab.label}, ${requestsByTab[tab.id].length} requests`}
                  tabIndex={activeTab === tab.id ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                >
                  <span>{tab.label}</span>
                  <span className="client-request-tab-count" aria-hidden="true">{requestsByTab[tab.id].length}</span>
                </button>
              ))}
            </div>
            <div
              className="client-request-tab-panel"
              id="my-requests-tab-panel"
              role="tabpanel"
              aria-labelledby={`my-requests-tab-${activeTab}`}
              tabIndex={0}
            >
              {loadingQuotes ? (
                <div className="client-requests-empty" role="status">Loading your quotes...</div>
              ) : !requests.length && activeTab === "booked" ? (
                <div className="client-requests-empty">
                  <span className="empty-icon"><Icon name="mail" size={24} /></span>
                  <h2>No requests yet</h2>
                  <p>Your consultation requests and appointments will appear here.</p>
                  <button className="button button-green" onClick={onCreate}>Request a consultation <Icon name="arrow" size={17} /></button>
                </div>
              ) : visibleRequests.length ? (
                <div className="client-request-list">
                  {visibleRequests.map((request) => {
                    const appointment = request.appointments?.[0];
                    const requestQuotes = quotes.filter((quote) => String(quote.requestId) === String(request.id));
                    return (
                      <article className="client-request-card" key={request.id}>
                        <div className="client-request-heading">
                          <div><span className="client-request-service">{request.service}</span><h2>{request.company}</h2></div>
                          <span className={`client-request-status status-${request.status.toLowerCase()}`}>{request.status}</span>
                        </div>
                        <div className="client-request-details">
                          <div><span>Contact</span><strong>{request.name}</strong><small>{request.email}</small></div>
                          <div><span>Submitted</span><strong>{formatOfficeDateTime(request.createdAt)}</strong></div>
                          <div><span>Appointment</span><strong>{appointment ? formatOfficeDateTime(appointment.scheduledAt) : "Not scheduled"}</strong><small>{appointment ? `${appointment.status} · ${appointment.durationMinutes} minutes` : "We will contact you about scheduling."}</small></div>
                        </div>
                        <div className="client-request-message">
                          <span>Request details</span>
                          <p>{request.message || "No additional details provided."}</p>
                        </div>
                        {requestQuotes.map((quote) => (
                          <RequestQuoteSummary
                            key={quote.id}
                            quote={quote}
                            onRespond={onRespond}
                            onDownload={onDownload}
                          />
                        ))}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="client-requests-empty">
                  <span className="empty-icon"><Icon name="mail" size={24} /></span>
                  <h2>{activeTab === "booked" ? "No booked requests" : activeTab === "quoted" ? "No quotes awaiting approval" : "No completed requests"}</h2>
                  <p>{activeTab === "booked" ? "New and scheduled requests will appear here." : activeTab === "quoted" ? "Requests with quotes waiting for your response will appear here." : "Completed or finalized requests will appear here."}</p>
                  {activeTab === "booked" && <button className="button button-green" onClick={onCreate}>Request a consultation <Icon name="arrow" size={17} /></button>}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function RequestsPage({ requests, onCreate, onEdit, onDelete, onStatusChange, onCreateQuote, loading }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All requests");

  const filteredRequests = requests.filter((request) => {
    const matchesStatus = statusFilter === "All requests" || request.status === statusFilter;
    const searchText = `${request.name} ${request.company} ${request.email} ${request.service}`.toLowerCase();
    return matchesStatus && searchText.includes(query.toLowerCase());
  });
  const newCount = requests.filter((request) => request.status === "New").length;
  const contactedCount = requests.filter((request) => request.status === "Contacted").length;
  const scheduledCount = requests.filter((request) => request.status === "Scheduled").length;

  return (
    <main className="requests-page">
      <div className="requests-container">
        <div className="dashboard-breadcrumb"><span>Workspace</span><span>/</span><b>Consultation requests</b></div>
        <div className="dashboard-heading">
          <div><h1>Request inbox</h1><p>Keep track of people looking for a little more peace of mind.</p></div>
        </div>
        <div className="stats-grid">
          <StatCard label="Total requests" value={requests.length} icon="people" tone="green" />
          <StatCard label="Needs a reply" value={newCount} icon="mail" tone="yellow" />
          <StatCard label="In conversation" value={contactedCount} icon="clock" tone="blue" />
          <StatCard label="Scheduled" value={scheduledCount} icon="check" tone="purple" />
        </div>
        <section className="inbox-panel">
          <div className="inbox-heading"><div><h2>All requests</h2><p>Manage your consultation conversations.</p></div><span className="result-count">{filteredRequests.length} {filteredRequests.length === 1 ? "request" : "requests"}</span></div>
          <div className="inbox-toolbar">
            <label className="search-box"><Icon name="chart" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people or companies" aria-label="Search requests" /></label>
            <label className="filter-select"><span className="sr-only">Filter by status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option>All requests</option><option>New</option><option>Contacted</option><option>Scheduled</option></select></label>
          </div>
          {loading ? (
            <div className="loading-state"><Icon name="clock" size={24} /><span>Loading requests...</span></div>
          ) : filteredRequests.length > 0 ? (
            <div className="request-table-wrap">
              <table className="request-table">
                <thead><tr><th>Contact</th><th>Service</th><th>Received</th><th>Status</th><th>Quote</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td><div className="contact-cell"><span className="contact-avatar">{request.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><span><b>{request.name}</b><small>{request.company} · {request.email}</small>{request.latestQuote && <small className="latest-quote-label">{request.latestQuote.quoteNumber} · {request.latestQuote.status}</small>}</span></div></td>
                      <td><span className="service-cell">{request.service}</span></td>
                      <td><span className="date-cell">{new Date(request.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span></td>
                      <td><label className={`status-select status-${request.status.toLowerCase()}`}><span className="sr-only">Status for {request.name}</span><select value={request.status} onChange={(event) => onStatusChange(request.id, event.target.value)}><option>New</option><option>Contacted</option><option>Scheduled</option></select></label></td>
                      <td>{request.status === "Contacted" ? <button className="quote-row-action" title={`Create quote for ${request.name}`} aria-label={`Create quote for ${request.name}`} onClick={() => onCreateQuote(request)}><Icon name="quote" size={16} /><span>{request.latestQuote ? "New quote" : "Create quote"}</span></button> : <span className="quote-unavailable">Mark contacted first</span>}</td>
                      <td><div className="row-actions"><button title={`Edit ${request.name}`} aria-label={`Edit ${request.name}`} onClick={() => onEdit(request)}><Icon name="edit" size={16} /></button><button title={`Delete ${request.name}`} aria-label={`Delete ${request.name}`} onClick={() => onDelete(request.id)}><Icon name="trash" size={16} /></button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state"><span className="empty-icon"><Icon name="mail" size={24} /></span><h3>{requests.length ? "No requests match your search" : "Your inbox is ready"}</h3><p>{requests.length ? "Try a different search or status filter." : "New consultation requests will show up here. Add one to get started."}</p>{!requests.length && <button className="button button-green" onClick={onCreate}><Icon name="plus" size={17} /> Add your first request</button>}</div>
          )}
        </section>
        <div className="dashboard-footnote"><Icon name="lock" size={15} /> Requests are stored securely by the API. Administrator sign-in is required for inbox changes.</div>
      </div>
    </main>
  );
}

function StatCard({ label, value, icon, tone }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}><Icon name={icon} size={19} /></span><div><span>{label}</span><strong>{value}</strong></div><span className="stat-trend"><Icon name="chart" size={15} /></span></article>;
}

function RequestModal({ request, client, onClose, onSave }) {
  const [form, setForm] = useState({
    name: request?.name || client?.name || "",
    company: request?.company || client?.company || "",
    email: request?.email || client?.email || "",
    service: request?.service || "Security assessment",
    message: request?.message || "",
    scheduledDate: getOfficeToday(),
    scheduledTime: "",
  });
  const [error, setError] = useState("");
  const [availableSlots, setAvailableSlots] = useState([]);
  const [loadingAvailability, setLoadingAvailability] = useState(false);
  const [availabilityMessage, setAvailabilityMessage] = useState("");
  const isClientBooking = Boolean(client && !request);

  useEffect(() => {
    if (!isClientBooking || !form.scheduledDate) return undefined;
    let active = true;
    setLoadingAvailability(true);
    setAvailabilityMessage("");

    apiFetch(`/appointments/availability?date=${encodeURIComponent(form.scheduledDate)}`)
      .then((data) => {
        if (!active) return;
        const slots = data.slots || [];
        setAvailableSlots(slots);
        setAvailabilityMessage(data.message || (slots.some((slot) => slot.available)
          ? ""
          : "No appointment times are available on this date."));
        setForm((current) => {
          if (slots.some((slot) => slot.time === current.scheduledTime && slot.available)) return current;
          return { ...current, scheduledTime: slots.find((slot) => slot.available)?.time || "" };
        });
      })
      .catch((availabilityError) => {
        if (!active) return;
        setAvailableSlots([]);
        setAvailabilityMessage(availabilityError.message);
      })
      .finally(() => {
        if (active) setLoadingAvailability(false);
      });

    return () => { active = false; };
  }, [isClientBooking, form.scheduledDate]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.company.trim() || !form.email.trim()) {
      setError("Please complete your name, company, and email.");
      return;
    }
    if (isClientBooking) {
      if (!form.scheduledDate || form.scheduledDate < getOfficeToday()) {
        setError("Choose a date that is today or later.");
        return;
      }
      if (!isOfficeWeekday(form.scheduledDate)) {
        setError("Appointments are available Monday through Saturday only.");
        return;
      }
      if (loadingAvailability) {
        setError("Please wait while available appointment times load.");
        return;
      }
      if (!availableSlots.some((slot) => slot.time === form.scheduledTime && slot.available)) {
        setError("That appointment time is unavailable. Please choose an available time.");
        return;
      }
      const selectedAt = new Date(`${form.scheduledDate}T${form.scheduledTime}:00+08:00`);
      if (selectedAt.getTime() <= Date.now()) {
        setError("Choose an appointment time in the future.");
        return;
      }
    }
    setError("");
    const { scheduledDate, scheduledTime, ...requestFields } = form;
    try {
      await onSave({
        ...requestFields,
        name: form.name.trim(),
        company: form.company.trim(),
        email: form.email.trim(),
        message: form.message.trim(),
        ...(isClientBooking && {
          scheduledAt: new Date(`${scheduledDate}T${scheduledTime}:00+08:00`).toISOString(),
        }),
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "The appointment could not be booked. Please try again.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="request-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><span className="modal-mark"><Icon name="shield" size={21} /></span><button className="modal-close" onClick={onClose} aria-label="Close dialog"><Icon name="close" size={19} /></button></div>
        <h2 id="modal-title">{request ? "Edit request" : "Let's start a conversation."}</h2>
        <p className="modal-description">{request ? "Update the contact details for this consultation request." : isClientBooking ? "Review your contact details and choose an office appointment." : "Tell us a little about your business. We'll get back to you to find a time to talk."}</p>
        <form onSubmit={handleSubmit}>
          <div className="form-row"><label>Your name<input autoFocus required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Jamie Taylor" /></label><label>Company<input required value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Your business" /></label></div>
          <label>Email address<input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@company.com" /></label>
          {isClientBooking && (
            <div className="appointment-fields">
              <label>Appointment date<input required type="date" min={getOfficeToday()} value={form.scheduledDate} onChange={(event) => { setError(""); setForm({ ...form, scheduledDate: event.target.value, scheduledTime: "" }); }} /></label>
              <label>Available time
                <select required value={form.scheduledTime} disabled={loadingAvailability || availableSlots.length === 0} onChange={(event) => { setError(""); setForm({ ...form, scheduledTime: event.target.value }); }}>
                  <option value="" disabled>{loadingAvailability ? "Loading available times…" : "Select an available time"}</option>
                  {availableSlots.map(({ time, available }) => (
                    <option key={time} value={time} disabled={!available}>
                      {new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit", timeZone: OFFICE_TIME_ZONE }).format(new Date(`${form.scheduledDate}T${time}:00+08:00`))}{available ? " · Available" : " · Unavailable"}
                    </option>
                  ))}
                </select>
              </label>
              <p className={`appointment-hours${availabilityMessage ? " availability-message" : ""}`} role={availabilityMessage ? "status" : undefined}>{availabilityMessage || "Available times update for the selected date. Office hours: Monday–Saturday, 9:00 AM–4:00 PM (Asia/Manila). Appointments are one hour."}</p>
            </div>
          )}
          <label>What can we help with?<select value={form.service} onChange={(event) => setForm({ ...form, service: event.target.value })}><option>Security assessment</option><option>Team awareness</option><option>Incident readiness</option><option>Not sure yet</option></select></label>
          <label>Anything else we should know? <span className="optional">(optional)</span><textarea rows="3" value={form.message} onChange={(event) => setForm({ ...form, message: event.target.value })} placeholder="A little context helps us make our first conversation useful." /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-green modal-submit" type="submit">{request ? "Save changes" : "Request a consultation"} <Icon name="arrow" size={17} /></button>
          <p className="privacy-note"><Icon name="lock" size={13} /> Your details stay between us.</p>
        </form>
      </section>
    </div>
  );
}

function QuoteModal({ request, onClose, onSave }) {
  const [employees, setEmployees] = useState("");
  const [devices, setDevices] = useState("");
  const [industry, setIndustry] = useState("");
  const [currency, setCurrency] = useState("");
  const [validUntil, setValidUntil] = useState(getDefaultValidUntil);
  const [taxRate, setTaxRate] = useState("0");
  const [discountRate, setDiscountRate] = useState("0");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [checklist, setChecklist] = useState(() => Object.fromEntries(CHECKLIST_ITEMS.map(({ code }) => [code, ""])));
  const [selections, setSelections] = useState(() => Object.fromEntries(RATE_CARD.map(({ code }) => [
    code,
    { phase: "", quantity: 1 },
  ])));
  const completedChecklist = CHECKLIST_ITEMS.every(({ code }) => checklist[code]);
  const phase1Items = RATE_CARD.filter(({ code }) => selections[code].phase === "phase1");
  const phase2Items = RATE_CARD.filter(({ code }) => selections[code].phase === "phase2");
  const phase1Subtotal = phase1Items.reduce((sum, service) => sum + service.price * 100 * Number(selections[service.code].quantity || 0), 0);
  const discountAmount = Math.round(phase1Subtotal * Number(discountRate || 0) / 100);
  const taxAmount = Math.round((phase1Subtotal - discountAmount) * Number(taxRate || 0) / 100);
  const phase1Total = phase1Subtotal - discountAmount + taxAmount;
  const phase2Total = phase2Items.reduce((sum, service) => sum + service.price * 100 * Number(selections[service.code].quantity || 0), 0);

  function applyRecommendations() {
    if (!completedChecklist) {
      setError("Record a response for every checklist item before applying recommendations.");
      return;
    }
    const recommendations = recommendQuoteItems(checklist);
    setSelections((current) => Object.fromEntries(RATE_CARD.map((service) => {
      const phase = recommendations.phase1.includes(service.code)
        ? "phase1"
        : recommendations.phase2.includes(service.code)
          ? "phase2"
          : "";
      const quantity = service.unit === "user"
        ? Math.max(1, Number(employees) || 1)
        : service.unit === "device"
          ? Math.max(1, Number(devices) || 1)
          : current[service.code].quantity;
      return [service.code, { phase, quantity }];
    })));
    setError("");
  }

  function updateSelection(code, field, value) {
    setSelections((current) => ({
      ...current,
      [code]: { ...current[code], [field]: value },
    }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!completedChecklist) {
      setError("Complete all checklist responses before sending the quote.");
      return;
    }
    if (!phase1Items.length) {
      setError("Select at least one Phase 1 service for the quote total.");
      return;
    }
    if (!employees || !devices || !industry.trim() || !currency.trim()) {
      setError("Enter the employee count, device count, industry, and currency.");
      return;
    }
    setError("");
    onSave({
      employees: Number(employees),
      devices: Number(devices),
      industry: industry.trim(),
      currency: currency.trim().toUpperCase(),
      validUntil,
      taxRate: Number(taxRate),
      discountRate: Number(discountRate),
      checklist,
      lineItems: phase1Items.map(({ code }) => ({ code, quantity: Number(selections[code].quantity) })),
      phase2Items: phase2Items.map(({ code }) => ({ code, quantity: Number(selections[code].quantity) })),
      notes: notes.trim(),
    });
  }

  function formattedRate(price) {
    return /^[A-Za-z]{3}$/.test(currency.trim())
      ? formatQuoteMoney(price * 100, currency.trim().toUpperCase())
      : price.toFixed(2);
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="request-modal quote-modal" role="dialog" aria-modal="true" aria-labelledby="quote-modal-title">
        <div className="modal-header">
          <span className="modal-mark"><Icon name="quote" size={21} /></span>
          <button className="modal-close" onClick={onClose} aria-label="Close dialog"><Icon name="close" size={19} /></button>
        </div>
        <h2 id="quote-modal-title">Prepare a service quote</h2>
        <p className="modal-description">For {request.name} at {request.company}. Checklist gaps determine priority and service recommendations; prices are fixed to the rate card.</p>
        <form onSubmit={handleSubmit}>
          <div className="quote-form-grid">
            <label>Employees<input required type="number" min="1" max="100000" step="1" value={employees} onChange={(event) => {
              const nextValue = event.target.value;
              setEmployees(nextValue);
              updateSelection("SA-05", "quantity", Math.max(1, Number(nextValue) || 1));
            }} /></label>
            <label>Devices<input required type="number" min="1" max="100000" step="1" value={devices} onChange={(event) => {
              const nextValue = event.target.value;
              setDevices(nextValue);
              updateSelection("SA-02", "quantity", Math.max(1, Number(nextValue) || 1));
            }} /></label>
            <label>Industry<input required maxLength="100" value={industry} onChange={(event) => setIndustry(event.target.value)} /></label>
            <label>Currency code<input required maxLength="3" pattern="[A-Za-z]{3}" placeholder="PHP" value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></label>
            <label>Valid until<input required type="date" min={getOfficeToday()} value={validUntil} onChange={(event) => setValidUntil(event.target.value)} /></label>
            <label>Tax %<input required type="number" min="0" max="100" step="0.01" value={taxRate} onChange={(event) => setTaxRate(event.target.value)} /></label>
            <label>Discount %<input required type="number" min="0" max="100" step="0.01" value={discountRate} onChange={(event) => setDiscountRate(event.target.value)} /></label>
          </div>

          <fieldset className="quote-checklist">
            <legend>Security checklist</legend>
            <p>Mark every control Y (yes), P (partial), N (no), or U (unsure). Unsure controls recommend a Security assessment.</p>
            {CHECKLIST_ITEMS.map((item) => (
              <label className="quote-checklist-row" key={item.code}>
                <span><b>{item.code}</b><span>{item.label}</span><small>{getChecklistPriority(item.code, checklist[item.code]) || ""}</small></span>
                <select required aria-label={`${item.code}: ${item.label}`} value={checklist[item.code]} onChange={(event) => setChecklist((current) => ({ ...current, [item.code]: event.target.value }))}>
                  <option value="">Select</option><option value="Y">Y — Yes</option><option value="P">P — Partial</option><option value="N">N — No</option><option value="U">U — Unsure</option>
                </select>
              </label>
            ))}
          </fieldset>
          <button type="button" className="button button-light quote-recommend-button" onClick={applyRecommendations}>Apply checklist recommendations</button>
          <div className="quote-services">
            <h3>Services and rate card</h3>
            <p>Use Phase 1 for the quoted total. Phase 2 is optional and priced separately.</p>
            <div className="quote-service-list">
              {RATE_CARD.map((service) => (
                <div className="quote-service-row" key={service.code}>
                  <div className="quote-service-name"><b>{service.code}</b><span>{service.service}</span><small>{formattedRate(service.price)} / {service.unit}</small></div>
                  <label>Qty<input aria-label={`${service.code} quantity`} type="number" min="1" max="10000" step="1" value={selections[service.code].quantity} disabled={!selections[service.code].phase || service.unit === "user" || service.unit === "device"} onChange={(event) => updateSelection(service.code, "quantity", event.target.value)} /></label>
                  <label>Phase<select aria-label={`${service.code} phase`} value={selections[service.code].phase} onChange={(event) => updateSelection(service.code, "phase", event.target.value)}><option value="">Not included</option><option value="phase1">Phase 1</option><option value="phase2">Phase 2 optional</option></select></label>
                </div>
              ))}
            </div>
          </div>
          <div className="quote-preview">
            <div><span>Phase 1 subtotal</span><b>{formattedRate(phase1Subtotal / 100)}</b></div>
            <div><span>Discount</span><b>-{formattedRate(discountAmount / 100)}</b></div>
            <div><span>Tax</span><b>{formattedRate(taxAmount / 100)}</b></div>
            <div className="quote-preview-total"><span>Phase 1 total</span><b>{formattedRate(phase1Total / 100)}</b></div>
            {phase2Total > 0 && <div><span>Optional Phase 2 (not included)</span><b>{formattedRate(phase2Total / 100)}</b></div>}
          </div>
          <label>Scope notes<textarea rows="3" maxLength="4000" value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add assumptions, exclusions, or context for consultant hours." /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-green modal-submit" type="submit">Send quote to client <Icon name="arrow" size={17} /></button>
        </form>
      </section>
    </div>
  );
}

export default App;
