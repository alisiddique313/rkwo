'use client';

import { FormEvent, useState } from 'react';

type FormKind = 'donor' | 'request';

const programs = [
  { number: '01', icon: '♥', title: 'Blood donor network', text: 'Connecting willing blood donors with people and families facing urgent medical needs.' },
  { number: '02', icon: '✚', title: 'Community wellbeing', text: 'Working alongside local communities to identify needs and support practical welfare initiatives.' },
  { number: '03', icon: '◉', title: 'Youth & volunteering', text: 'Creating meaningful ways for young people and community members to serve with care.' },
];

export default function Home() {
  const [formKind, setFormKind] = useState<FormKind | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form).entries());
    setBusy(true); setNotice('');
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000'}/api/community/${formKind === 'donor' ? 'donors' : 'blood-requests'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.message || 'We could not submit your details. Please try again.');
      setNotice(formKind === 'donor' ? 'Thank you. Your donor registration has been received.' : 'Your request has been received. If this is a life-threatening emergency, contact the nearest hospital immediately.');
      form.reset();
    } catch (error) { setNotice(error instanceof Error ? error.message : 'Something went wrong. Please try again.'); }
    finally { setBusy(false); }
  }

  return <main>
    <div className="topline"><div className="wrap topline-inner"><span>Gilgit-Baltistan, Pakistan</span><span>Community • Compassion • Service</span></div></div>
    <header className="header"><div className="wrap nav-wrap">
      <a className="brand" href="#home" aria-label="RKWO home"><span className="brand-mark">R</span><span><b>RKWO</b><small>WELFARE ORGANIZATION</small></span></a>
      <nav className="nav"><a href="#about">About</a><a href="#programs">Our work</a><a href="#blood">Blood services</a><a href="#volunteer">Get involved</a><a href="/donate">Donate</a></nav>
      <a className="nav-cta" href="/donate">Donate with USDC <span>↗</span></a>
    </div></header>

    <section className="hero" id="home"><div className="hero-shape shape-one"/><div className="hero-shape shape-two"/><div className="wrap hero-grid">
      <div className="hero-copy"><div className="eyebrow"><span/> ROOTED IN GILGIT-BALTISTAN</div><h1>Small acts of care.<br/><em>A stronger</em> community.</h1><p className="hero-lead">RKWO brings people together to support communities, connect blood donors and make help easier to reach when it matters most.</p><div className="hero-actions"><a className="btn btn-primary" href="#blood">Find blood support <span>↗</span></a><a className="text-link" href="#about">Discover RKWO <span>→</span></a></div><div className="hero-note"><span className="note-icon">✦</span><span>Built on local connection. Guided by compassion.</span></div></div>
      <div className="hero-art"><div className="art-orbit orbit-a"/><div className="art-orbit orbit-b"/><div className="art-card card-top"><span className="mini-icon red">♥</span><span><b>Blood donor network</b><small>People helping people</small></span></div><div className="art-center"><div className="mountain">⌁</div><div className="heart">♥</div><span>COMMUNITY FIRST</span></div><div className="art-card card-bottom"><span className="mini-icon gold">✦</span><span><b>Local action</b><small>Stronger together</small></span></div><div className="art-spark spark-a">✳</div><div className="art-spark spark-b">✦</div></div>
    </div><div className="wrap hero-bottom"><span>01 / COMMUNITY</span><span className="hero-bottom-line"/><span>GILGIT-BALTISTAN</span></div></section>

    <section className="intro section" id="about"><div className="wrap intro-grid"><div><div className="eyebrow dark"><span/> WHO WE ARE</div><h2>Care begins when<br/>we <em>show up.</em></h2></div><div className="intro-text"><p>RKWO is a community-focused welfare organization working to make support more accessible across Gilgit-Baltistan. We believe meaningful change starts with people who care about the place they call home.</p><p>From connecting blood donors to encouraging volunteer action, our aim is simple: bring communities closer to the help they need.</p><a className="text-link dark-link" href="#programs">Explore our work <span>→</span></a></div></div></section>

    <section className="programs section" id="programs"><div className="wrap"><div className="section-head"><div><div className="eyebrow"><span/> HOW WE HELP</div><h2>Turning compassion<br/>into <em>action.</em></h2></div><p>Practical community support starts with listening, connecting and taking action together.</p></div><div className="program-grid">{programs.map(item=><article className="program-card" key={item.number}><div className="program-top"><span className="program-icon">{item.icon}</span><span className="program-number">{item.number}</span></div><h3>{item.title}</h3><p>{item.text}</p><a href={item.number === '01' ? '#blood' : '#volunteer'} aria-label={`Learn about ${item.title}`}>Explore <span>↗</span></a></article>)}</div></div></section>

    <section className="blood section" id="blood"><div className="wrap blood-grid"><div className="blood-copy"><div className="eyebrow"><span/> BLOOD DONOR CONNECTION</div><h2>One willing donor<br/>can make a <em>difference.</em></h2><p>Join the RKWO donor community or submit a blood requirement. We will use the information you provide to coordinate follow-up. Donor contact details are not published publicly.</p><div className="blood-actions"><button className="btn btn-light" onClick={()=>{setFormKind('donor');setNotice('');}}>Register as a donor <span>↗</span></button><button className="btn btn-outline-light" onClick={()=>{setFormKind('request');setNotice('');}}>Request blood support</button></div><div className="privacy-note">▣ &nbsp; Your personal details are handled privately.</div></div><div className="blood-side"><div className="blood-side-top"><span>THE POWER OF GIVING</span><span>♥</span></div><div className="blood-drop">♥</div><div className="blood-side-bottom"><b>Be there for someone.</b><span>Register today. Help when you can.</span></div></div></div></section>

    <section className="involved section" id="volunteer"><div className="wrap involved-grid"><div><div className="eyebrow dark"><span/> BE PART OF IT</div><h2>Good things happen<br/>when we <em>come together.</em></h2></div><div className="involved-panel"><p>Whether you can give your time, share your skills or help connect people in your area, there is a place for you in the RKWO community.</p><a className="btn btn-primary" href="#contact">I want to volunteer <span>↗</span></a><small>Tell us a little about yourself and our team can get in touch.</small></div></div></section>

    <section className="contact section" id="contact"><div className="wrap contact-row"><div><div className="eyebrow"><span/> LET'S CONNECT</div><h2>Let's make care<br/><em>go further.</em></h2></div><div className="contact-info"><p>Have a question, a community idea or want to work with RKWO? We'd be glad to hear from you.</p><b className="contact-pending">Official contact details will be published here soon.</b><small>Gilgit-Baltistan, Pakistan</small></div></div></section>

    <footer className="footer"><div className="wrap footer-main"><a className="brand footer-brand" href="#home"><span className="brand-mark">R</span><span><b>RKWO</b><small>WELFARE ORGANIZATION</small></span></a><p>Community at heart.<br/>Compassion in action.</p><div className="footer-links"><a href="#about">About</a><a href="#programs">Our work</a><a href="#blood">Blood services</a><a href="#volunteer">Volunteer</a><a href="/donate">Donate</a></div></div><div className="wrap footer-bottom"><span>© {new Date().getFullYear()} RKWO. All rights reserved.</span><span>Made for the community of Gilgit-Baltistan.</span></div></footer>

    {formKind && <div className="modal-backdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)setFormKind(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="form-title"><button className="modal-close" onClick={()=>setFormKind(null)} aria-label="Close">×</button><div className="eyebrow dark"><span/> RKWO COMMUNITY</div><h2 id="form-title">{formKind==='donor'?'Join the donor network':'Blood support request'}</h2><p className="modal-intro">{formKind==='donor'?'Share your details so our team can contact you when a matching need arises.':'Share the essential details so our team can review and follow up.'}</p><form onSubmit={submitForm} className="community-form">
      {formKind==='donor' ? <><label>Full name<input name="fullName" required maxLength={100} placeholder="Your full name"/></label><label>Phone number<input name="phone" required maxLength={30} placeholder="03XX XXXXXXX"/></label><div className="form-row"><label>Blood group<select name="bloodGroup" required defaultValue=""><option value="" disabled>Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(x=><option key={x}>{x}</option>)}</select></label><label>District / area<input name="district" required maxLength={100} placeholder="e.g. Gilgit"/></label></div><label>Availability<select name="availability" defaultValue="available"><option value="available">Available for contact</option><option value="limited">Limited availability</option><option value="unavailable">Not currently available</option></select></label></> : <><label>Patient / contact name<input name="contactName" required maxLength={100} placeholder="Contact person's name"/></label><label>Phone number<input name="phone" required maxLength={30} placeholder="03XX XXXXXXX"/></label><div className="form-row"><label>Required blood group<select name="bloodGroup" required defaultValue=""><option value="" disabled>Select</option>{['A+','A-','B+','B-','AB+','AB-','O+','O-'].map(x=><option key={x}>{x}</option>)}</select></label><label>Units needed<input name="units" type="number" min="1" max="20" required placeholder="1"/></label></div><label>Hospital / location<input name="location" required maxLength={180} placeholder="Hospital and city / district"/></label><label>When is it needed?<select name="urgency" defaultValue="urgent"><option value="urgent">Urgent</option><option value="today">Today</option><option value="scheduled">Scheduled</option></select></label></>}
      <label className="consent"><input type="checkbox" required/> I agree that RKWO may contact me about this submission.</label><button className="btn btn-primary submit-btn" disabled={busy}>{busy?'Submitting…':'Submit securely'} <span>↗</span></button>{notice&&<div className="form-notice" role="status">{notice}</div>}<small className="form-disclaimer">Please do not use this form as a substitute for emergency medical services. Contact the nearest hospital in an emergency.</small>
    </form></div></div>}
  </main>;
}
