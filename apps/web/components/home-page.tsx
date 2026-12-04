import Button from '@mui/material/Button'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import BloodtypeOutlinedIcon from '@mui/icons-material/BloodtypeOutlined'
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded'
import VolunteerActivismOutlinedIcon from '@mui/icons-material/VolunteerActivismOutlined'
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined'

const initiatives = [
  { icon: <BloodtypeOutlinedIcon />, label: 'BLOOD DONATION', title: 'A little of you can mean the world.', description: 'We believe finding a blood donor should never be a journey taken alone.' },
  { icon: <FavoriteBorderRoundedIcon />, label: 'COMMUNITY WELFARE', title: 'Care that reaches further.', description: 'Standing with families and communities when support matters most.' },
  { icon: <VolunteerActivismOutlinedIcon />, label: 'VOLUNTEER WITH US', title: 'Good grows when we do it together.', description: 'There is a place for everyone in building a more caring community.' },
]

function Brand() {
  return <a href="#top" className="brand" aria-label="RKWO home"><span className="brand-mark"><BloodtypeOutlinedIcon fontSize="small" /></span><span><strong>RKWO</strong><small>WELFARE ORGANIZATION</small></span></a>
}

export function HomePage() {
  return <main id="top">
    <div className="topline"><div className="container top-inner"><span><PlaceOutlinedIcon /> Serving Gilgit-Baltistan, Pakistan</span><span>People helping people. Always.</span></div></div>
    <header className="header"><div className="container nav"><Brand /><nav aria-label="Main navigation"><a href="#about">About us</a><a href="#work">Our work</a><a href="#community">Get involved</a><a href="/sign-in">Sign in</a></nav><Button href="#community" variant="contained" disableElevation className="nav-button">Donate funds <ArrowForwardIcon fontSize="small" /></Button></div></header>
    <section className="hero"><div className="container hero-grid"><div className="hero-copy"><div className="eyebrow"><span /> ROOTED IN GILGIT-BALTISTAN</div><h1>For every life.<br /><em>For each other.</em></h1><p>When a community comes together, hope travels further. We&apos;re here to connect people, care, and the help that matters.</p><div className="hero-actions"><Button href="/donor" variant="contained" disableElevation size="large">Register as a blood donor <ArrowForwardIcon fontSize="small" /></Button><Button href="#about" variant="outlined" size="large">Get to know us</Button></div><div className="hero-note"><span className="note-icon"><FavoriteBorderRoundedIcon /></span><span><strong>Made possible by people like you.</strong><br />Every act of kindness makes a difference.</span></div></div><div className="hero-image" role="img" aria-label="Community volunteers outside a clinic in Gilgit-Baltistan"><div className="image-caption"><span className="caption-mark"><BloodtypeOutlinedIcon /></span><span><strong>Care starts with us.</strong><small>A community that shows up for one another.</small></span></div></div></div></section>
    <div className="mission-strip"><div className="container strip-inner"><span>ONE COMMUNITY. ONE PURPOSE.</span><p>Bringing people together to make care more accessible, compassionate, and human.</p><a href="#about">Our story <ArrowForwardIcon fontSize="small" /></a></div></div>
    <section className="section container" id="work"><div className="section-heading"><div><div className="eyebrow"><span /> WHAT WE DO</div><h2>Here for the moments<br /><em>that matter most.</em></h2></div><p>From connecting blood donors to supporting our neighbours, our work begins with a simple idea: no one should face a difficult moment alone.</p></div><div className="initiative-grid">{initiatives.map(item => <article className="initiative" key={item.label}><div className="initiative-icon">{item.icon}</div><span className="card-label">{item.label}</span><h3>{item.title}</h3><p>{item.description}</p></article>)}</div></section>
    <section className="about-section" id="about"><div className="container about-inner"><div><div className="eyebrow"><span /> ABOUT RKWO</div><h2>Care is at the heart<br />of everything we do.</h2></div><div><p>RKWO is a welfare organization rooted in Gilgit-Baltistan. We believe in the strength of community and the power of people coming together to support one another.</p><a href="#community" className="text-link">Be part of our community <ArrowForwardIcon fontSize="small" /></a></div></div></section>
    <section className="container community" id="community"><div><div className="eyebrow"><span /> BETTER, TOGETHER</div><h2>There&apos;s always a way to help.</h2><p>Register as a blood donor and keep your availability up to date. Online fundraising and volunteer services are still being developed.</p><a href="/donor" className="text-link">Register as a blood donor <ArrowForwardIcon fontSize="small" /></a></div><div className="community-mark"><FavoriteBorderRoundedIcon /></div></section>
    <footer><div className="container footer-inner"><Brand /><p>Rooted in community. Guided by compassion.<br />Gilgit-Baltistan, Pakistan</p><span>© {new Date().getFullYear()} RKWO. All rights reserved.</span></div></footer>
  </main>
}
