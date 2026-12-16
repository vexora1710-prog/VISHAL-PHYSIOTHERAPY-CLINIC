import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, LoaderCircle, Menu, Moon, Stethoscope, Sun, X } from 'lucide-react';
import { api } from './api';
import { config, galleryImages, treatments } from './data';

const entrance = { initial: { opacity: 0, y: 16 }, animate: { opacity: 1, y: 0 }, transition: { duration: .45 } };
const navItems = [['About', '/about'], ['Treatments', '/treatments'], ['Why us', '/why-us'], ['Gallery', '/gallery'], ['Contact', '/contact']];
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function useTheme() {
  const [dark, setDark] = useState(() => localStorage.getItem('clinic-theme') === 'dark');
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('clinic-theme', dark ? 'dark' : 'light');
  }, [dark]);
  return { dark, toggle: () => setDark((value) => !value) };
}

function Header() {
  const { dark, toggle } = useTheme();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  return <header className="sticky top-0 z-40 border-b border-ink/5 bg-paper/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#10251f]/90">
    <div className="container-page flex h-[76px] items-center justify-between">
      <Link to="/" className="flex items-center gap-3" aria-label="Vishal Physiotherapy Clinic home">
        <img src="/physiotherapy-logo.png" alt="" aria-hidden="true" width="44" height="44" className="h-11 w-11 rounded-full object-cover" />
        <span className="leading-tight"><strong className="block font-display text-[17px] text-ink dark:text-white">Vishal Physiotherapy</strong><small className="text-[11px] uppercase tracking-[.19em] text-forest dark:text-mint">Clinic · Thiruvarur</small></span>
      </Link>
      <nav className="hidden items-center gap-7 lg:flex" aria-label="Main navigation">
        {navItems.map(([label, path]) => <NavLink key={path} to={path} className={({ isActive }) => `nav-link ${isActive ? 'nav-active' : ''}`}>{label}</NavLink>)}
      </nav>
      <div className="hidden items-center gap-3 lg:flex">
        <button className="icon-btn" onClick={toggle} aria-label={`Switch to ${dark ? 'light' : 'dark'} theme`}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <Link className="button-primary !py-3 !px-5" to="/appointment">Book a visit <ArrowRight size={16} /></Link>
      </div>
      <div className="flex items-center gap-2 lg:hidden">
        <button className="icon-btn" onClick={toggle} aria-label="Toggle color theme">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
        <button className="icon-btn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Close menu' : 'Open menu'}>{open ? <X size={20} /> : <Menu size={20} />}</button>
      </div>
    </div>
    {open && <nav className="border-t border-ink/5 px-6 pb-5 pt-3 dark:border-white/10 lg:hidden" aria-label="Mobile navigation">{navItems.map(([label, path]) => <NavLink key={path} to={path} className="block py-3 text-sm font-medium">{label}</NavLink>)}<Link to="/appointment" className="button-primary mt-2">Book an appointment <ArrowRight size={16} /></Link></nav>}
  </header>;
}

function Footer() {
  const footerLinks = [
    ['About', '/about'],
    ['Treatments', '/treatments'],
    ['Gallery', '/gallery'],
    ['Contact', '/contact'],
  ];

  return <footer className="bg-ink text-white">
    <div className="container-page grid gap-12 px-1 py-16 md:grid-cols-[1.4fr_.8fr] md:py-20">
      <div>
        <Link to="/" className="inline-block font-display text-[28px] leading-tight text-white sm:text-[30px]">Vishal Physiotherapy Clinic</Link>
        <p className="mt-7 max-w-[390px] text-[15px] leading-7 text-white/65 sm:text-base">Physiotherapy care and movement support in Thiruvarur, Tamil Nadu.</p>
        <p className="mt-4 max-w-[430px] text-sm leading-6 text-white/50">Please seek professional medical advice for your individual needs.</p>
      </div>
      <nav aria-label="Footer navigation" className="md:pl-10">
        <h3 className="text-xl font-semibold text-white">Explore</h3>
        <div className="mt-7 grid gap-4 text-[16px] text-white/70">
          {footerLinks.map(([name, path]) => <Link key={path} to={path} className="w-fit transition-colors duration-200 hover:text-white">{name}</Link>)}
        </div>
      </nav>
    </div>
    <div className="border-t border-white/10">
      <div className="container-page flex flex-col justify-between gap-3 px-1 py-5 text-xs text-white/50 sm:flex-row sm:items-center">
        <span>© {new Date().getFullYear()} Vishal Physiotherapy Clinic.</span>
        <span>Information on this site is not a substitute for clinical assessment.</span>
      </div>
    </div>
  </footer>;
}

function Layout({ children }: { children: ReactNode }) {
  return <><Header /><main>{children}</main><Footer /></>;
}

function PageIntro({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return <section className="section-wrap pb-8"><motion.div {...entrance} className="mx-auto max-w-3xl text-center"><p className="eyebrow">{eyebrow}</p><h1 className="heading-xl mt-4">{title}</h1><p className="body-copy mx-auto mt-5 max-w-2xl">{text}</p></motion.div></section>;
}

function TreatmentCard({ treatment }: { treatment: (typeof treatments)[number] }) {
  return <article className="group rounded-[24px] border border-ink/10 bg-white p-6 transition hover:-translate-y-1 hover:shadow-card dark:border-white/10 dark:bg-white/[.04]">
    <div className="flex items-start justify-between"><span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl border border-forest/10 bg-mint/60 backdrop-blur-sm dark:border-mint/15 dark:bg-mint/10"><img src="/hand-medical-plus.png" alt="" aria-hidden="true" width="48" height="48" className="h-11 w-11 object-contain" /></span><span className="text-xs font-semibold tracking-widest text-forest/50">CARE</span></div>
    <h3 className="mt-6 font-display text-xl text-ink dark:text-white">{treatment.name}</h3><p className="mt-3 min-h-[52px] text-sm leading-6 text-ink/65 dark:text-white/65">{treatment.summary}</p>
    <Link to="/appointment" state={{ treatment: treatment.name }} className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-forest group-hover:gap-3 dark:text-mint">Request appointment <ArrowRight size={16} /></Link>
  </article>;
}

function Home() {
  return <>
    <section className="hero-section">
      <div className="container-page grid items-center gap-10 py-14 md:min-h-[610px] md:grid-cols-[1.05fr_.95fr] md:py-20">
        <motion.div {...entrance}><p className="eyebrow"><span className="mr-2 inline-block h-2 w-2 rounded-full bg-coral align-middle" />MOVEMENT · CARE · WELLBEING</p>
          <h1 className="mt-6 max-w-2xl font-display text-5xl leading-[1.04] tracking-tight text-ink dark:text-white sm:text-6xl lg:text-[70px]">Expert Physiotherapy Care for a <span className="italic text-forest dark:text-mint">Pain-Free Life</span></h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-ink/70 dark:text-white/70">Personalized physiotherapy and rehabilitation care focused on pain relief, recovery and everyday movement.</p>
          <p className="mt-4 text-sm font-semibold text-ink/75 dark:text-white/75">Dr. S. Vijay · MPT (Neuro), COMT, MIAP · 22 Years of Experience</p>
          <div className="mt-8 flex flex-wrap gap-3"><Link to="/appointment" className="button-primary">Request an appointment <ArrowRight size={17} /></Link><Link to="/treatments" className="button-secondary">Explore treatments</Link></div>
          <p className="mt-5 text-xs text-ink/50 dark:text-white/45">Appointment requests are confirmed by the clinic; submitting a request does not guarantee a booking.</p>
        </motion.div>
        <motion.div {...entrance} transition={{ duration: .6, delay: .12 }} className="relative mx-auto w-full max-w-[500px]">
          <div className="absolute -left-5 -top-5 h-32 w-32 rounded-full bg-mint dark:bg-forest/30" /><div className="absolute -bottom-5 -right-4 h-40 w-40 rounded-full bg-[#f7d8c8]/70 dark:bg-coral/10" />
          <div className="relative overflow-hidden rounded-[38px] rounded-bl-[120px] shadow-card"><img className="h-[390px] w-full object-cover object-center md:h-[465px]" src="/doctor-with-patient-physiotherapy-clinic.jpg" alt="Physiotherapist assisting a patient with a rehabilitation exercise" /><div className="absolute inset-0 bg-gradient-to-t from-ink/25 via-transparent to-transparent" /><div className="absolute bottom-5 left-5 rounded-2xl border border-white/50 bg-white/90 px-4 py-3 text-sm text-ink shadow-lg backdrop-blur-md"><span className="block font-semibold">Personalized physiotherapy</span><span className="mt-1 block text-xs text-ink/60">Focused on your comfort and recovery</span></div></div>
        </motion.div>
      </div>
    </section>
    <section className="container-page -mt-2 pb-12"><div className="grid gap-3 rounded-3xl border border-ink/10 bg-white p-5 dark:border-white/10 dark:bg-white/[.04] sm:grid-cols-3 sm:p-7">{[['01', 'Listen first', 'Care begins with understanding your needs.'], ['02', 'Plan together', 'Discuss your options and goals with your clinician.'], ['03', 'Progress steadily', 'Build a manageable plan around your daily life.']].map(([n, h, p]) => <div key={n} className="flex gap-4 p-3"><span className="font-display text-2xl text-coral">{n}</span><div><h2 className="font-semibold text-ink dark:text-white">{h}</h2><p className="mt-1 text-sm leading-6 text-ink/60 dark:text-white/60">{p}</p></div></div>)}</div></section>
    <section className="section-wrap bg-white dark:bg-[#10251f]"><div className="container-page"><div className="section-heading"><div><p className="eyebrow">HOW WE CAN HELP</p><h2 className="heading-lg mt-3">Physiotherapy services</h2></div><Link to="/treatments" className="text-link">View all services <ArrowRight size={17} /></Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{treatments.slice(0, 3).map((t) => <TreatmentCard key={t.slug} treatment={t} />)}</div></div></section>
    <section className="container-page section-wrap"><div className="rounded-[32px] bg-forest px-7 py-12 text-white md:flex md:items-center md:justify-between md:px-12"><div><p className="text-xs font-bold tracking-[.2em] text-mint">NEXT STEP</p><h2 className="mt-3 max-w-xl font-display text-3xl md:text-4xl">Have a question or want to visit?</h2><p className="mt-3 text-sm text-white/70">Send an appointment request or contact the clinic.</p></div><Link to="/appointment" className="button-light mt-7 md:mt-0">Request an appointment <ArrowRight size={16} /></Link></div></section>
  </>;
}

function About() {
  return <><PageIntro eyebrow="ABOUT THE CLINIC" title="Care grounded in listening" text="Vishal Physiotherapy Clinic serves the Thiruvarur community. Contact the clinic to learn about the practitioner, available services and appointment arrangements." />
    <section className="container-page section-wrap pt-4">
      <article className="doctor-profile">
        <div className="doctor-portrait">
          <img src="/dr-s-vijay.jpeg" alt="Dr. S. Vijay, physiotherapy professional" width="600" height="576" />
          <div className="doctor-experience" aria-label="22 plus years of professional experience">
            <span className="doctor-experience-number">22+</span>
            <span className="doctor-experience-label">Years<br />Experience</span>
          </div>
        </div>
        <div className="doctor-profile-content">
          <Stethoscope className="doctor-decoration" size={48} aria-hidden="true" />
          <p className="eyebrow">ABOUT THE DOCTOR</p>
          <h2 className="doctor-name">Dr. S. Vijay</h2>
          <p className="doctor-qualifications">MPT (Neuro), COMT, MIAP</p>
          <p className="doctor-biography">Dr. S. Vijay is a qualified physiotherapy professional with 22 years of experience in physiotherapy and rehabilitation. Holding qualifications in MPT (Neuro), COMT and MIAP, he focuses on neurological rehabilitation, pain management and personalized physiotherapy care. His approach emphasizes individual patient assessment and rehabilitation plans based on each patient's needs.</p>
          <div className="doctor-expertise-wrap">
            <h3 className="doctor-expertise-heading">Areas of focus</h3>
            <ul className="doctor-expertise">
              <li>Neuro Rehabilitation</li>
              <li>Pain Management</li>
              <li>Physiotherapy</li>
              <li>Patient Rehabilitation</li>
            </ul>
          </div>
          <div className="doctor-actions">
            <Link to="/appointment" className="button-primary">Book an Appointment <ArrowRight size={16} /></Link>
            <Link to="/treatments" className="button-secondary">Explore Treatments</Link>
          </div>
        </div>
      </article>
    </section></>;
}

function Treatments() {
  return <><PageIntro eyebrow="TREATMENTS" title="Support for movement and function" text="Explore the service areas below. Suitability and treatment plans are determined by an individual clinical assessment." /><section className="container-page section-wrap pt-2"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{treatments.map((t) => <TreatmentCard key={t.slug} treatment={t} />)}</div><p className="mt-8 rounded-2xl bg-mint/60 p-5 text-sm leading-6 text-ink/70 dark:bg-white/5 dark:text-white/65">Service descriptions are general information, not diagnoses or treatment guarantees. Please confirm current availability with the clinic.</p></section></>;
}

function WhyUs() {
  const points = [['22 Years of Clinical Experience', 'Professional experience across physiotherapy and rehabilitation.'], ['Specialized Neuro Qualifications', 'MPT (Neuro), COMT and MIAP professional qualifications.'], ['Multiple Rehabilitation Categories', 'Neuro, surgical, pain, spine, cardio-pulmonary, hand and more.'], ['Individualized Patient Care', 'Care planning based on a professional assessment and individual needs.'], ['Professional Treatment Assessment', 'Treatment suitability is discussed with the treating professional.'], ['Patient-Centered Rehabilitation', 'A respectful approach focused on the patient’s goals and comfort.']];
  return <><PageIntro eyebrow="WHY CHOOSE US" title="Care that starts with you" text="We aim to provide a respectful, collaborative experience. These are care principles—not claims of specific results or outcomes." /><section className="container-page section-wrap pt-2"><div className="grid gap-4 sm:grid-cols-2">{points.map(([title, copy], i) => <div className="card-surface flex gap-5" key={title}><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-mint font-semibold text-forest dark:bg-white/10 dark:text-mint">0{i + 1}</span><div><h2 className="font-display text-xl text-ink dark:text-white">{title}</h2><p className="mt-2 text-sm leading-6 text-ink/65 dark:text-white/65">{copy}</p></div></div>)}</div></section></>;
}

function Gallery() {
  const [selected, setSelected] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState('All');
  const closeRef = useRef<HTMLButtonElement>(null);
  const categories = ['All', ...new Set(galleryImages.map((image) => image.category))];
  const visibleImages = useMemo(() => activeCategory === 'All' ? galleryImages : galleryImages.filter((image) => image.category === activeCategory), [activeCategory]);

  useEffect(() => {
    if (selected === null) return;
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelected(null);
      if (event.key === 'ArrowRight') setSelected((index) => index === null ? 0 : (index + 1) % visibleImages.length);
      if (event.key === 'ArrowLeft') setSelected((index) => index === null ? 0 : (index + visibleImages.length - 1) % visibleImages.length);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [selected, visibleImages.length]);

  function trapTab(event: React.KeyboardEvent<HTMLDivElement>) { if (event.key !== 'Tab') return; const controls = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button')); const first = controls[0]; const last = controls[controls.length - 1]; if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); } else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); } }
  return <>
    <PageIntro eyebrow="GALLERY" title="Care in motion" text="Explore the movement and rehabilitation approaches represented across our treatment areas. Every care plan is discussed with a clinician and shaped around individual needs." />
    <section className="container-page section-wrap pt-2">
      <div className="gallery-toolbar">
        <div className="gallery-filters" role="group" aria-label="Filter gallery by treatment category">
          {categories.map((category) => <button key={category} type="button" className={`gallery-filter ${activeCategory === category ? 'gallery-filter-active' : ''}`} aria-pressed={activeCategory === category} onClick={() => { setActiveCategory(category); setSelected(null); }}>{category === 'All' ? 'All treatments' : category}</button>)}
        </div>
        <p className="gallery-disclaimer">Illustrative stock photography · These are not photographs of this clinic or its patients.</p>
      </div>
      <div className="gallery-grid" aria-live="polite">
        {visibleImages.map((image, index) => <article className="gallery-card" key={image.src}>
          <button type="button" onClick={() => setSelected(index)} className="gallery-card-button" aria-label={`View ${image.name}: ${image.alt}`}>
            <div className="gallery-photo-wrap">
              <img src={image.src} alt={image.alt} className="gallery-photo" width="1100" height="850" loading={index < 3 ? 'eager' : 'lazy'} decoding="async" />
              <span className="gallery-photo-label">Illustrative photo</span>
              <span className="gallery-open-label">View photo <ArrowRight size={14} /></span>
            </div>
            <div className="gallery-card-copy">
              <span className="gallery-category">{image.category}</span>
              <h2>{image.name}</h2>
              <p>{image.description}</p>
            </div>
          </button>
        </article>)}
      </div>
    </section>
    {selected !== null && visibleImages[selected] && <div role="dialog" aria-modal="true" aria-label={`${visibleImages[selected].name} image preview`} className="gallery-lightbox" onClick={() => setSelected(null)} onKeyDown={trapTab}>
      <button ref={closeRef} className="gallery-lightbox-close" aria-label="Close preview" onClick={() => setSelected(null)}><X size={22} /></button>
      <button className="gallery-lightbox-nav gallery-lightbox-previous" aria-label="Previous image" onClick={(event) => { event.stopPropagation(); setSelected((selected + visibleImages.length - 1) % visibleImages.length); }}><ChevronLeft size={25} /></button>
      <figure className="gallery-lightbox-content" onClick={(event) => event.stopPropagation()}>
        <img src={visibleImages[selected].src} alt={visibleImages[selected].alt} />
        <figcaption><span>{visibleImages[selected].category}</span><h2>{visibleImages[selected].name}</h2><p>{visibleImages[selected].description}</p><small>Illustrative stock photography · not a clinic photograph</small></figcaption>
      </figure>
      <button className="gallery-lightbox-nav gallery-lightbox-next" aria-label="Next image" onClick={(event) => { event.stopPropagation(); setSelected((selected + 1) % visibleImages.length); }}><ChevronRight size={25} /></button>
    </div>}
  </>;
}

function Appointment() {
  const location = useLocation();
  const treatmentPrefill = (location.state as { treatment?: string } | null)?.treatment || new URLSearchParams(location.search).get('treatment') || '';
  const [date, setDate] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', age: '', gender: '', date: '', treatment: treatmentPrefill, healthConcern: '', notes: '', consent: false });
  const [status, setStatus] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [submissionKey, setSubmissionKey] = useState(() => crypto.randomUUID());
  function update(key: keyof typeof form, value: string | boolean) { setForm((current) => ({ ...current, [key]: value })); }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    const formElement = event.currentTarget;
    try {
      const companyFax = new FormData(formElement).get('companyFax');
      const result = await api.book({ ...form, age: Number(form.age), companyFax }, submissionKey);
      const emailPending = !result.clinicEmailSent || !result.patientAcknowledgementSent;
      setStatus({
        type: 'success',
        text: emailPending
          ? `Your appointment request is saved as pending. Booking reference: ${result.bookingId}. An email notification could not be sent; submit again to safely retry it. This is not a confirmed appointment.`
          : `${result.message} Your booking reference is ${result.bookingId}.`,
      });
      if (!emailPending) {
        setForm((current) => ({ ...current, name: '', email: '', phone: '', age: '', gender: '', date: '', healthConcern: '', notes: '', consent: false }));
        setDate('');
        setSubmissionKey(crypto.randomUUID());
      }
    } catch (error) {
      setStatus({ type: 'error', text: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setLoading(false);
    }
  }
  return <><PageIntro eyebrow="APPOINTMENT" title="Request a visit" text="Complete the form to request an appointment. The clinic will contact you to confirm availability; your request is not a confirmed booking." /><section className="container-page section-wrap pt-2"><form onSubmit={submit} className="mx-auto max-w-3xl rounded-[28px] bg-white p-6 shadow-card dark:bg-white/[.05] md:p-10">
     <input name="companyFax" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px]" />
    {status && <div role="status" className={`mb-6 rounded-xl p-4 text-sm ${status.type === 'error' ? 'bg-red-50 text-red-800' : 'bg-emerald-50 text-emerald-900'}`}>{status.text}</div>}
    <div className="grid gap-5 sm:grid-cols-2"><Field label="Patient Full Name" required><input autoComplete="name" required maxLength={100} value={form.name} onChange={(e) => update('name', e.target.value)} /></Field><Field label="Email Address" required><input type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={(e) => update('email', e.target.value)} /></Field><Field label="Mobile Number" required><input type="tel" autoComplete="tel" required minLength={7} maxLength={20} value={form.phone} onChange={(e) => update('phone', e.target.value)} /></Field><Field label="Age" required><input type="number" min="1" max="120" required value={form.age} onChange={(e) => update('age', e.target.value)} /></Field><Field label="Gender" required><select required value={form.gender} onChange={(e) => update('gender', e.target.value)}><option value="">Select gender</option>{['Male', 'Female', 'Other', 'Prefer not to say'].map((gender) => <option key={gender}>{gender}</option>)}</select></Field>
      <Field label="Preferred date" required><input type="date" min={today()} required value={date} onChange={(e) => { setDate(e.target.value); setForm((f) => ({ ...f, date: e.target.value })); }} /></Field>
      <Field label="Select Treatment" required><select required value={form.treatment} onChange={(e) => update('treatment', e.target.value)}><option value="">Select a service</option>{treatments.map((t) => <option key={t.slug} value={t.name}>{t.name}</option>)}</select></Field><Field label="Brief Description of Health Concern" required><textarea rows={3} required maxLength={1000} value={form.healthConcern} onChange={(e) => update('healthConcern', e.target.value)} placeholder="Briefly describe your concern" /></Field><Field label="Additional Notes"><textarea rows={3} maxLength={1000} value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Optional notes" /></Field></div>
    <label className="mt-5 flex gap-3 text-sm leading-6 text-ink/70 dark:text-white/65"><input type="checkbox" required checked={form.consent} onChange={(e) => update('consent', e.target.checked)} className="mt-1" /><span>I consent to the clinic processing this appointment information to respond to and manage my request.</span></label>
    <p className="mt-5 text-xs leading-5 text-ink/55 dark:text-white/50">Please avoid sensitive medical details. Your appointment request is subject to clinic confirmation. See our <Link to="/privacy" className="underline">privacy policy</Link>.</p>
    <button className="button-primary mt-6 w-full sm:w-auto" disabled={loading} aria-busy={loading}>{loading && <LoaderCircle size={16} aria-hidden="true" className="animate-spin" />} {loading ? 'Sending request…' : 'Send appointment request'} {!loading && <ArrowRight size={16} />}</button>
  </form></section></>;
}

function Field({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  return <label className="form-field"><span>{label}{required && <span className="ml-1 text-coral" aria-hidden="true">*</span>}</span>{children}</label>;
}

function Contact() {
  return <><PageIntro eyebrow="CONTACT" title="We’re here to help" text="Reach out with a question or use the appointment form to request a visit." /><section className="container-page section-wrap pt-2"><div className="card-surface"><p className="eyebrow">CLINIC DETAILS</p><h2 className="mt-3 font-display text-3xl text-ink dark:text-white">VISHAL PHYSIOTHERAPY CLINIC</h2><p className="mt-2 text-sm font-semibold text-forest dark:text-mint">Dr. S. Vijay · MPT (Neuro), COMT, MIAP</p><div className="mt-7 grid gap-5 text-sm"><div><span className="block text-xs uppercase tracking-wider text-ink/45 dark:text-white/45">Location</span><span className="mt-1 block">{config.address}</span></div><div><span className="block text-xs uppercase tracking-wider text-ink/45 dark:text-white/45">Phone</span><a className="mt-1 block text-forest dark:text-mint" href={`tel:${config.phone}`}>{config.phone}</a><a className="mt-1 block text-forest dark:text-mint" href={`tel:${config.phoneSecondary}`}>{config.phoneSecondary}</a></div><div><span className="block text-xs uppercase tracking-wider text-ink/45 dark:text-white/45">Email</span><a className="mt-1 block text-forest dark:text-mint" href={`mailto:${config.email}`}>{config.email}</a></div>  <div className="flex flex-wrap gap-3"><a className="button-secondary" href={`tel:${config.phone}`}>Call clinic</a><a className="button-secondary" href={`https://wa.me/91${config.phone}`} target="_blank" rel="noreferrer">WhatsApp</a></div><a className="text-link" href={config.maps} target="_blank" rel="noreferrer">Get directions <ArrowRight size={16} /></a></div></div></section></>;
}

function Legal({ privacy }: { privacy: boolean }) {
  return <><PageIntro eyebrow="INFORMATION" title={privacy ? 'Privacy policy' : 'Terms of use'} text="Please read this information before using the website." /><section className="container-page section-wrap pt-0"><article className="prose-clinic">
    {privacy ? <><h2>Information we collect</h2><p>When you submit an appointment request or contact form, the clinic receives the information you enter, such as your name, contact details, preferred appointment date and message. Do not send sensitive medical details through these forms.</p><h2>How information is used</h2><p>Submitted details are used to respond to your request, manage appointments and communicate about clinic services. Appointment records are stored in the clinic’s configured database.</p><h2>Sharing and retention</h2><p>Information may be processed by the hosting, database and email providers configured by the clinic. Retention periods and access controls should be set by the clinic according to applicable law and operational needs. Contact the clinic to ask about your information or request correction or deletion where applicable.</p><h2>Security and contact</h2><p>Reasonable technical measures are configured, but no internet transmission is guaranteed secure. Contact the clinic using verified contact details to ask a privacy question. This page should be reviewed against the clinic’s actual practices and local legal requirements before launch.</p><p>Last updated: December 2026.</p></> : <><h2>Website information</h2><p>Website content is general information about physiotherapy service areas. It is not medical advice, diagnosis or a substitute for a consultation with a qualified healthcare professional.</p><h2>Appointment requests</h2><p>Submitting a request does not mean an appointment has been accepted or confirmed. The clinic must contact you to confirm date and time. If you have an emergency, contact local emergency services rather than using this website.</p><h2>Use of the site</h2><p>Use the site lawfully and provide accurate contact information. Do not submit confidential or sensitive health information through website forms. Service availability is subject to confirmation by the clinic.</p><h2>Updates</h2><p>Information may change as clinic details are verified. The clinic should obtain appropriate review of these terms for its jurisdiction before publishing.</p><p>Last updated: December 2026.</p></>}
  </article></section></>;
}

function NotFound() { return <section className="container-page section-wrap text-center"><p className="eyebrow">404</p><h1 className="heading-lg mt-3">Page not found</h1><Link className="button-primary mt-7" to="/">Back to home</Link></section>; }

export default function App() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    const metadata: Record<string, [string, string]> = {
      '/': ['Vishal Physiotherapy Clinic | Thiruvarur', 'Physiotherapy care in Thiruvarur. Explore services and request an appointment.'],
      '/about': ['About the Clinic | Vishal Physiotherapy Clinic', 'Learn about Vishal Physiotherapy Clinic in Thiruvarur.'],
      '/treatments': ['Physiotherapy Treatments | Vishal Physiotherapy Clinic', 'Explore physiotherapy service areas at Vishal Physiotherapy Clinic.'],
      '/why-us': ['Why Choose Us | Vishal Physiotherapy Clinic', 'Learn about the clinic’s care principles and approach.'],
      '/gallery': ['Gallery | Vishal Physiotherapy Clinic', 'Illustrative movement and healthcare imagery.'],
      '/appointment': ['Request an Appointment | Vishal Physiotherapy Clinic', 'Request an appointment with Vishal Physiotherapy Clinic in Thiruvarur.'],
      '/contact': ['Contact | Vishal Physiotherapy Clinic', 'Contact Vishal Physiotherapy Clinic in Thiruvarur.'],
      '/privacy': ['Privacy Policy | Vishal Physiotherapy Clinic', 'How appointment and contact information is handled.'],
      '/terms': ['Terms of Use | Vishal Physiotherapy Clinic', 'Terms and important health information for this website.'],
    };
    const [title, description] = metadata[location.pathname] || ['Page not found | Vishal Physiotherapy Clinic', 'The requested clinic website page could not be found.'];
    document.title = title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', description);
    document.querySelector('meta[property="og:title"]')?.setAttribute('content', title);
    document.querySelector('meta[property="og:description"]')?.setAttribute('content', description);
  }, [location.pathname]);
  return <Layout><AnimatePresence mode="wait"><motion.div key={location.pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .16 }}>
    <Routes>
      <Route path="/" element={<Home />} /><Route path="/about" element={<About />} /><Route path="/treatments" element={<Treatments />} /><Route path="/why-us" element={<WhyUs />} /><Route path="/gallery" element={<Gallery />} /><Route path="/appointment" element={<Appointment />} /><Route path="/contact" element={<Contact />} /><Route path="/privacy" element={<Legal privacy />} /><Route path="/terms" element={<Legal privacy={false} />} /><Route path="*" element={<NotFound />} />
    </Routes>
  </motion.div></AnimatePresence></Layout>;
}
