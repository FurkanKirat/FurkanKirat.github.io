'use strict';

// NOTE: fetch() is blocked on file:// — serve locally with `npx serve .` or VS Code Live Server.
// On GitHub Pages it works without any setup.

let allProjects = [];
let activeFilter = 'All';

// ── Entry point ────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  Promise.all([
    fetch('config.json').then(r => r.json()),
    fetch('projects.json').then(r => r.json()),
  ])
    .then(([config, projects]) => {
      applyConfig(config);
      allProjects = projects;
      buildFilterBar();
      renderGrid();
    })
    .catch(err => {
      console.error('Failed to load data files:', err);
      const empty = document.getElementById('projects-empty');
      if (empty) {
        empty.hidden = false;
        empty.textContent = 'Could not load site data. Serve via a local server (e.g. npx serve .).';
      }
    });

  initNav();
  initScrollSpy();
});

// ── Config → DOM ───────────────────────────────────────────────────────────────

function applyConfig(c) {
  // <title> + meta description
  document.title = `${c.name} — Portfolio`;
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', `${c.name} — ${c.title}`);

  // Nav
  setText('.nav-logo', c.initials);
  setResumeHref(c.resume);

  // Hero
  setText('.hero-greeting', c.hero?.greeting ?? 'Hi, I\'m');
  setText('.hero-name',     c.name);
  setText('.hero-title',    c.title);
  setText('.hero-bio',      c.hero?.bio ?? '');

  // About
  const aboutEl = document.getElementById('about-text');
  if (aboutEl && Array.isArray(c.about?.paragraphs)) {
    aboutEl.innerHTML = c.about.paragraphs
      .map((p, i) => `<p${i > 0 ? ' class="about-para2"' : ''}>${escHtml(p)}</p>`)
      .join('');
  }

  // Skills
  const skillsEl = document.getElementById('skills-list');
  if (skillsEl && Array.isArray(c.skills)) {
    skillsEl.innerHTML = c.skills
      .map(s => `<span class="skill-tag">${escHtml(s)}</span>`)
      .join('');
  }

  // Contact
  setText('#contact-blurb', c.contact?.blurb ?? '');
  buildContactLinks(c.contact?.links ?? []);

  // Footer
  setText('#footer-name', c.name);
}

function setText(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.textContent = value ?? '';
}

function setResumeHref(path) {
  if (!path) return;
  ['#nav-resume', '#hero-resume'].forEach(id => {
    const el = document.querySelector(id);
    if (el) el.href = path;
  });
}

// ── Contact links ──────────────────────────────────────────────────────────────

const CONTACT_ICONS = {
  email: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M2 7l10 7 10-7"/></svg>`,
  github: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>`,
  linkedin: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`,
  twitter: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-4.714-6.231-5.401 6.231H2.746l7.73-8.835L1.254 2.25H8.08l4.259 5.63zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
  youtube: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 00-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 00.502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 002.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 002.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>`,
  website: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"/></svg>`,
  _fallback: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
};

function buildContactLinks(links) {
  const container = document.getElementById('contact-links');
  if (!container) return;

  const isEmail = link => link.type === 'email' || link.href?.startsWith('mailto:');

  container.innerHTML = links.map(link => {
    const icon  = CONTACT_ICONS[link.type] ?? CONTACT_ICONS._fallback;
    const ext   = !isEmail(link) ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a href="${escAttr(link.href)}" class="contact-link"${ext}>${icon}<span>${escHtml(link.label)}</span></a>`;
  }).join('');
}

// ── Filter bar ─────────────────────────────────────────────────────────────────

function buildFilterBar() {
  const bar = document.getElementById('filter-bar');
  if (!bar) return;
  const tags = collectTags(allProjects);

  bar.innerHTML = ['All', ...tags]
    .map(tag => `<button class="filter-btn${tag === 'All' ? ' active' : ''}" data-tag="${escAttr(tag)}">${escHtml(tag)}</button>`)
    .join('');

  bar.addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    bar.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    activeFilter = btn.dataset.tag;
    renderGrid();
  });
}

function collectTags(projects) {
  const seen = new Set();
  projects.forEach(p => (p.tags ?? []).forEach(t => seen.add(t)));
  return Array.from(seen).sort();
}

// ── Card rendering ─────────────────────────────────────────────────────────────

function renderGrid() {
  const grid  = document.getElementById('projects-grid');
  const empty = document.getElementById('projects-empty');

  const visible = activeFilter === 'All'
    ? allProjects
    : allProjects.filter(p => (p.tags ?? []).includes(activeFilter));

  if (visible.length === 0) {
    grid.innerHTML = '';
    empty.hidden = false;
    empty.textContent = `No projects tagged "${activeFilter}".`;
    return;
  }

  empty.hidden = true;
  grid.innerHTML = visible.map(buildCard).join('');
}

function buildCard(project) {
  const { title = '', description = '', tags = [], links = {}, featured = false, status, badge, image, imageFit } = project;
  const isActive   = status === 'active';
  const isComplete = status === 'complete';

  const tagsHtml = [
    ...tags.map(t => `<span class="tag">${escHtml(t)}</span>`),
    badge ? `<span class="tag tag--stat">${escHtml(badge)}</span>` : '',
  ].join('');

  const linksHtml = buildCardLinks(links);
  const statusBadge = isActive
    ? `<span class="badge-active"><span class="badge-dot" aria-hidden="true"></span>Active</span>`
    : isComplete
      ? `<span class="badge-complete">Complete</span>`
      : '';

  return `
    <article class="card${featured ? ' card--featured' : ''}${isActive ? ' card--active' : ''}">
      ${image
        ? `<img class="card-image" src="${escAttr(image)}"${imageFit ? ` style="object-fit:${escAttr(imageFit)}"` : ''} alt="${escAttr(title)}" loading="lazy" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'card-image-placeholder card-image-placeholder--blank'}))">`
        : ''}
      <div class="card-header">
        <div class="card-title-row">
          <h3 class="card-title">${escHtml(title)}</h3>
          ${statusBadge}
        </div>
        <div class="card-tags">${tagsHtml}</div>
      </div>
      <p class="card-desc">${escHtml(description)}</p>
      ${linksHtml ? `<div class="card-links">${linksHtml}</div>` : ''}
    </article>
  `;
}

function buildCardLinks(links) {
  const out = [];

  // github: omit/null → hidden | "private" → lock indicator | URL → link
  if (links.github === 'private') {
    out.push(`<span class="card-link card-link--private">${iconLock()}<span>Private</span></span>`);
  } else if (links.github) {
    out.push(`<a href="${escAttr(links.github)}" class="card-link" target="_blank" rel="noopener noreferrer">${iconGitHub()}<span>GitHub</span></a>`);
  }

  if (links.nuget)     out.push(`<a href="${escAttr(links.nuget)}"     class="card-link" target="_blank" rel="noopener noreferrer">${iconNuGet()}<span>NuGet</span></a>`);
  if (links.openupm)   out.push(`<a href="${escAttr(links.openupm)}"   class="card-link" target="_blank" rel="noopener noreferrer">${iconNuGet()}<span>OpenUPM</span></a>`);
  if (links.steam)     out.push(`<a href="${escAttr(links.steam)}"     class="card-link" target="_blank" rel="noopener noreferrer">${iconSteam()}<span>Steam</span></a>`);
  if (links.playstore) out.push(`<a href="${escAttr(links.playstore)}" class="card-link" target="_blank" rel="noopener noreferrer">${iconPlayStore()}<span>Play Store</span></a>`);
  if (links.demo)      out.push(`<a href="${escAttr(links.demo)}"      class="card-link" target="_blank" rel="noopener noreferrer">${iconExternal()}<span>Live Demo</span></a>`);
  if (links.website)   out.push(`<a href="${escAttr(links.website)}"   class="card-link" target="_blank" rel="noopener noreferrer">${iconGlobe()}<span>Website</span></a>`);

  return out.join('');
}

// ── Card SVG icons ─────────────────────────────────────────────────────────────

function iconLock() {
  return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>`;
}

function iconGlobe() {
  return `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 010 20M12 2a15.3 15.3 0 000 20"/></svg>`;
}

function iconNuGet() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`;
}

function iconPlayStore() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3.18 23.76c.3.17.65.2.99.07l13.12-7.57-2.89-2.89-11.22 10.39zm-1.68-20.5C1.19 3.6 1 4.04 1 4.56v14.88c0 .52.19.96.5 1.3l.07.06 8.34-8.34v-.19L1.57 3.2l-.07.06zM20.56 10.4l-2.68-1.55-3.18 3.18 3.18 3.18 2.7-1.56c.77-.44.77-1.81-.02-2.25zM4.17.24L17.29 7.8 14.4 10.7 3.18.31a1.18 1.18 0 01.99-.07z"/></svg>`;
}

function iconGitHub() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z"/></svg>`;
}

function iconSteam() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11.979 0C5.678 0 .511 4.86.022 11.037l6.432 2.658c.545-.371 1.203-.59 1.912-.59.063 0 .125.004.188.006l2.861-4.142V8.91c0-2.495 2.028-4.524 4.524-4.524 2.494 0 4.524 2.031 4.524 4.527s-2.03 4.525-4.524 4.525h-.105l-4.076 2.911c0 .052.004.105.004.159 0 1.875-1.515 3.396-3.39 3.396-1.635 0-3.016-1.173-3.331-2.727L.436 15.27C1.862 20.307 6.486 24 11.979 24c6.627 0 11.999-5.373 11.999-12S18.605 0 11.979 0zm-3.675 17.357l-1.583-.654a2.535 2.535 0 001.301 1.201 2.535 2.535 0 003.285-1.434 2.535 2.535 0 00-1.434-3.285 2.53 2.53 0 00-2.009.073l1.634.677c.926.383 1.368 1.45.985 2.376a1.832 1.832 0 01-2.179.046zm10.22-9.025a3.016 3.016 0 00-3.016-3.016 3.016 3.016 0 00-3.015 3.016 3.016 3.016 0 003.015 3.016 3.016 3.016 0 003.017-3.016zm-5.28.002a2.264 2.264 0 012.265-2.264 2.264 2.264 0 012.263 2.264 2.264 2.264 0 01-2.263 2.265 2.264 2.264 0 01-2.266-2.265z"/></svg>`;
}

function iconExternal() {
  return `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`;
}

// ── Navigation ─────────────────────────────────────────────────────────────────

function initNav() {
  const toggle = document.querySelector('.nav-toggle');
  const links  = document.querySelector('.nav-links');
  if (!toggle || !links) return;

  toggle.addEventListener('click', () => {
    const isOpen = links.classList.toggle('open');
    toggle.setAttribute('aria-expanded', isOpen);
  });

  links.querySelectorAll('a').forEach(a => {
    a.addEventListener('click', () => {
      links.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
    });
  });
}

function initScrollSpy() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a[href^="#"]');
  if (!sections.length || !navLinks.length) return;

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(link => {
        link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`);
      });
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  sections.forEach(s => observer.observe(s));
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escAttr(str) {
  return String(str).replace(/"/g, '&quot;');
}
