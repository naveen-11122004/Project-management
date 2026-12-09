import { describe, it, expect } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
Object.assign(globalThis, { location: { origin: 'http://localhost', pathname: '/' } });
const { AppRoutes } = await import('../../routes');
const renderAt = (path) => renderToStaticMarkup(h(MemoryRouter, { initialEntries: [path], children: h(AppRoutes) }));

describe('approved public marketing routes', () => {
  it('renders Pricing with approved AED plans', () => {
    const html = renderAt('/pricing');
    expect(html).toContain('PM Starter');
    expect(html).toContain('PM Teams');
    expect(html).toContain('PM Enterprise');
    expect(html).toContain('AED');
  });
  it('renders Support and approved support channels', () => {
    const html = renderAt('/support');
    expect(html).toContain('Limber Lithe Support');
    expect(html).toContain('contact@limberlithe.com');
    expect(html).toContain('+971 54 767 0055');
  });
  it('renders the canonical Terms page and alias', () => {
    const canonical = renderAt('/terms');
    const alias = renderAt('/support/terms-and-conditions');
    expect(canonical).toContain('Terms and Conditions');
    expect(alias).toContain('Terms and Conditions');
    expect(canonical).toContain('30 November 2026');
  });
  it('keeps checkout payment disabled', () => {
    const html = renderAt('/checkout?plan=starter&billing=monthly&members=5');
    expect(html).toContain('Complete purchase');
    expect(html).toContain('payments are not enabled');
  });
});
