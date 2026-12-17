/* The seven demo sites, in walking order (the walk starts at the right end of the street). Facts are the ones shown (and sourced) on each demo page. */
window.BLOCK_SITES = [
  { id: 'cut-and-pride', name: 'Cut and Pride Barbershop', sign: 'Cut and Pride', sub: 'BARBERSHOP', kind: 'Barbershop', place: 'Downtown · 101 Crawford St',
    href: 'sites/cut-and-pride-barbershop.html', size: 'One page', font: 'Zilla Slab', weight: 700, neon: '#ff3b63', awn: ['#b80f2a', '#efe7da'], wall: '#4a1c24', pole: true,
    blurb: 'Clients meet your barbers, price their visit and go straight to your Setmore booking.',
    b: { ww: 4.8, roof: 10.4, set: 0.9, style: 'arched' } },
  { id: 'golden-edge', name: 'Golden Edge Barbershop', sign: 'Golden Edge', sub: 'BARBERSHOP', kind: 'Barbershop', place: 'Midtown · 2100 Travis St',
    href: 'sites/golden-edge-barbershop.html', size: 'One page', font: 'Bodoni Moda', weight: 700, neon: '#ffc53d', awn: ['#c9a227', '#17130b'], wall: '#2a2418', pole: true,
    blurb: 'Clients check your price list, estimate a visit and book on your Vagaro page.',
    b: { ww: 4.5, roof: 8.6, set: -0.3, style: 'deco' } },
  { id: 'sparkles', name: 'Sparkles House Cleaning Services', sign: 'Sparkles', sub: 'HOUSE CLEANING', kind: 'House cleaning', place: 'South Loop · near NRG Park',
    href: 'sites/starter-sparkles-house-cleaning/index.html', size: 'One page', font: 'Bricolage Grotesque', weight: 800, neon: '#5fe4ff', awn: ['#0c6e8c', '#cfeaf6'], wall: '#173a4a', sparkle: true,
    blurb: 'Customers pick the clean they need and call you in one tap. The estimate form is a demo and sends nothing yet.',
    b: { ww: 5.0, roof: 6.7, set: -0.8, style: 'stucco' } },
  { id: 'red-eye', name: 'Red Eye Gallery Tattoo Studio', sign: 'Red Eye', sub: 'GALLERY · TATTOO', kind: 'Tattoo studio', place: 'Downtown · 804 William St',
    href: 'sites/plus-red-eye-gallery-tattoo/index.html', size: 'Five pages', font: 'Bodoni Moda', weight: 700, neon: '#ff2b2b', awn: ['#8f1414', '#160909'], wall: '#241012', eye: true,
    blurb: 'Your work sells first: a gallery, your artists and answers to common questions. The request form is a demo for now.',
    b: { ww: 4.3, roof: 9.2, set: 0.5, style: 'gable' } },
  { id: 'unlimited-auto', name: 'Unlimited Auto Services', sign: 'UNLIMITED AUTO', sub: 'SERVICES', kind: 'Auto repair', place: 'Midtown · 2918 Austin St',
    href: 'sites/standard-unlimited-auto-services/index.html', size: 'Five pages', font: 'Oswald', weight: 700, neon: '#ffd21f', awn: ['#f2c31b', '#101a2e'], wall: '#16213a', hazard: true,
    blurb: 'Drivers see what you fix, get directions and call in one tap. The repair request form is a demo for now.',
    b: { ww: 5.2, roof: 6.9, set: -0.2, style: 'garage' } },
  { id: 'humble-nation', name: 'Humble Nation Barbershop', sign: 'Humble Nation', sub: 'BARBERSHOP', kind: 'Barbershop', place: 'Midtown · 2101 Smith St, Ste 235',
    href: 'sites/humble-nation-barbershop.html', size: 'One page', font: 'Cormorant Garamond', weight: 700, neon: '#6dffb0', awn: ['#1f4d38', '#c9a24a'], wall: '#12261d', pole: true,
    blurb: 'New clients see your private suite before they visit, pick a service and book on Vagaro.',
    b: { ww: 4.5, roof: 11.8, set: -1.0, style: 'tower' } },
  { id: 'jays', name: 'Jay’s Barbershop & Shave Parlor', sign: 'JAY’S', sub: 'BARBERSHOP & SHAVE PARLOR', kind: 'Barbershop', place: 'Oak Forest · 3415 Oak Forest Dr',
    href: 'sites/jays-barbershop-shave-parlor.html', size: 'One page', font: 'Oswald', weight: 700, neon: '#72a7ff', awn: ['#b22234', '#e9ddc2'], wall: '#1b2739', pole: true,
    blurb: 'Your shave menu is one scroll away, and the book button goes straight to Squire.',
    b: { ww: 4.8, roof: 8.0, set: 0.4, style: 'siding' } }
];

/* the empty storefront at the end of the walk: not a business */
window.BLOCK_NEXT = { id: 'next', next: true, name: 'Your window could be next', sign: 'NEXT: YOU', sub: '', font: 'Big Shoulders Display', weight: 900,
  neon: '#ffc53d', awn: ['#ffd36a', '#8e2a55'], wall: '#43245c', b: { ww: 4.8, roof: 7.6, set: .2, style: 'open' } };
