import React, { useEffect, useState } from "react";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3000/api").replace(/\/$/, "");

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
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    trash: <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16" /></>,
    mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
    sparkle: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z" /></>,
  };

  return <svg {...common}>{paths[name] || paths.shield}</svg>;
}

function App() {
  const [requests, setRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [adminToken, setAdminToken] = useState(() => window.sessionStorage.getItem(STORAGE_KEY) || "");
  const [route, setRoute] = useState(() => {
    if (window.location.pathname === "/how-it-works") {
      window.history.replaceState({}, "", "/services");
      return "/services";
    }
    return window.location.pathname;
  });
  const [formOpen, setFormOpen] = useState(false);
  const [editingRequest, setEditingRequest] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    function handlePopState() {
      if (window.location.pathname === "/how-it-works") {
        window.history.replaceState({}, "", "/services");
        setRoute("/services");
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
      "/services": "Services and process",
      "/about": "About us",
      "/requests": "Request inbox",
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
        if (error.status === 401) {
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
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(""), 3800);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  function openForm(request = null) {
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
        setRequests((current) => current.map((request) => request.id === updated.id ? updated : request));
        setNotice("Request updated.");
      } else {
        const data = await apiFetch("/requests", {
          method: "POST",
          body: JSON.stringify(values),
        });
        setRequests((current) => [normalizeRequest(data.request), ...current]);
        setNotice("Thanks! Your request has been received.");
      }
      setFormOpen(false);
      setEditingRequest(null);
    } catch (error) {
      setNotice(error.message);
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
      setRequests((current) => current.map((request) => request.id === id ? updated : request));
      setNotice("Request status updated.");
    } catch (error) {
      setNotice(error.message);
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
    window.sessionStorage.setItem(STORAGE_KEY, data.token);
    setAdminToken(data.token);
  }

  function logout() {
    window.sessionStorage.removeItem(STORAGE_KEY);
    setAdminToken("");
  }

  const isRequestsPage = route === "/requests";
  const currentPage = {
    "/": <HomePage onOpenForm={() => openForm()} onNavigate={navigate} />,
    "/services": <ServicesPage onOpenForm={() => openForm()} />,
    "/about": <AboutPage />,
    "/requests": (
      <RequestsPage
        requests={requests}
        onCreate={() => openForm()}
        onEdit={openForm}
        onDelete={deleteRequest}
        onStatusChange={updateStatus}
        loading={loadingRequests}
        authenticated={Boolean(adminToken)}
        onLogin={login}
        onLogout={logout}
      />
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
            <a href="/services" aria-current={route === "/services" ? "page" : undefined} onClick={(event) => navigate(event, "/services")}>What We do</a>
            <a href="/about" aria-current={route === "/about" ? "page" : undefined} onClick={(event) => navigate(event, "/about")}>About us</a>
            <a className="nav-dashboard" href="/requests" aria-current={isRequestsPage ? "page" : undefined} onClick={(event) => navigate(event, "/requests")}>
              Request inbox
            </a>
            <button className={`button ${isRequestsPage ? "button-dark" : "button-dark nav-cta"}`} onClick={() => openForm()}>
              {isRequestsPage ? <><Icon name="plus" size={17} /> New request</> : <>Get a free consultation <Icon name="arrow" size={17} /></>}
            </button>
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
            <a href="/services" onClick={(event) => navigate(event, "/services")}>Services and process</a>
            <a href="/about" onClick={(event) => navigate(event, "/about")}>About us</a>
            <a href="/requests" onClick={(event) => navigate(event, "/requests")}>Request inbox</a>
          </div>
          <div className="footer-contact">
            <span>Have a question?</span>
            <button onClick={() => openForm()}><Icon name="mail" size={16} /> Let&apos;s talk</button>
            <p>Friendly advice, no pressure.</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} SecureStart Security</span>
          <span className="footer-note"><Icon name="lock" size={14} /> Thoughtful security, made simple.</span>
        </div>
      </footer>

      {formOpen && (
        <RequestModal
          request={editingRequest}
          onClose={() => { setFormOpen(false); setEditingRequest(null); }}
          onSave={saveRequest}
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
    </main>
  );
}

function AboutPage() {
  return (
    <main className="page-content about-section section-pad">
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
              <div>
                <h3>Developer name</h3>
                <p>Frontend developer</p>
                <span>Profile coming soon</span>
              </div>
            </article>
            <article className="team-card">
              <div className="team-avatar team-avatar-alt" aria-hidden="true">02</div>
              <div>
                <h3>Developer name</h3>
                <p>Full-stack developer</p>
                <span>Profile coming soon</span>
              </div>
            </article>
          </div>
        </section>
      </div>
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

function RequestsPage({ requests, onCreate, onEdit, onDelete, onStatusChange, loading, authenticated, onLogin, onLogout }) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All requests");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  async function handleLogin(event) {
    event.preventDefault();
    setLoginError("");
    try {
      await onLogin(email, password);
    } catch (error) {
      setLoginError(error.message);
    }
  }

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
          <button className="button button-green" onClick={authenticated ? onLogout : onCreate}>{authenticated ? "Sign out" : "Add a request"}</button>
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
                <thead><tr><th>Contact</th><th>Service</th><th>Received</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {filteredRequests.map((request) => (
                    <tr key={request.id}>
                      <td><div className="contact-cell"><span className="contact-avatar">{request.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase()}</span><span><b>{request.name}</b><small>{request.company} · {request.email}</small></span></div></td>
                      <td><span className="service-cell">{request.service}</span></td>
                      <td><span className="date-cell">{new Date(request.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span></td>
                      <td><label className={`status-select status-${request.status.toLowerCase()}`}><span className="sr-only">Status for {request.name}</span><select value={request.status} onChange={(event) => onStatusChange(request.id, event.target.value)}><option>New</option><option>Contacted</option><option>Scheduled</option></select></label></td>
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
      {!authenticated && (
        <div className="admin-login-panel">
          <h2>Admin sign-in</h2>
          <form className="admin-login-form" onSubmit={handleLogin}>
            <div className="form-row">
              <label>Email address
                <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required />
              </label>
              <label>Password
                <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" required />
              </label>
            </div>
            {loginError && <p className="form-error" role="alert">{loginError}</p>}
            <button className="button button-green" type="submit">Sign in <Icon name="arrow" size={17} /></button>
          </form>
          <p className="admin-login-note">Admin access is required to view and manage requests.</p>
        </div>
      )}
    </main>
  );
}

function StatCard({ label, value, icon, tone }) {
  return <article className="stat-card"><span className={`stat-icon ${tone}`}><Icon name={icon} size={19} /></span><div><span>{label}</span><strong>{value}</strong></div><span className="stat-trend"><Icon name="chart" size={15} /></span></article>;
}

function RequestModal({ request, onClose, onSave }) {
  const [form, setForm] = useState({
    name: request?.name || "",
    company: request?.company || "",
    email: request?.email || "",
    service: request?.service || "Security assessment",
    message: request?.message || "",
  });
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (!form.name.trim() || !form.company.trim() || !form.email.trim()) {
      setError("Please complete your name, company, and email.");
      return;
    }
    onSave({
      ...form,
      name: form.name.trim(),
      company: form.company.trim(),
      email: form.email.trim(),
      message: form.message.trim(),
    });
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="request-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
        <div className="modal-header"><span className="modal-mark"><Icon name="shield" size={21} /></span><button className="modal-close" onClick={onClose} aria-label="Close dialog"><Icon name="close" size={19} /></button></div>
        <h2 id="modal-title">{request ? "Edit request" : "Let's start a conversation."}</h2>
        <p className="modal-description">{request ? "Update the contact details for this consultation request." : "Tell us a little about your business. We'll get back to you to find a time to talk."}</p>
        <form onSubmit={handleSubmit}>
          <div className="form-row"><label>Your name<input autoFocus value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Jamie Taylor" /></label><label>Company<input value={form.company} onChange={(event) => setForm({ ...form, company: event.target.value })} placeholder="Your business" /></label></div>
          <label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="you@company.com" /></label>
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

export default App;
