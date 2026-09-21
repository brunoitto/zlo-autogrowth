import { chromium, expect } from '@playwright/test';

// Start the application separately. Override BASE_URL to verify another local port.
const base = process.env.BASE_URL || 'http://localhost:3000';
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1050 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
try {
  await page.goto(`${base}/dashboard`);
  await expect(page.getByRole('heading', { name: 'Tudo pronto para crescer.' })).toBeVisible();
  await expect(page.getByText('Contatos na base', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/zlo-dashboard-desktop.png', fullPage: true });
  const routes = ['memoria', 'assistente', 'agentes', 'atendimento', 'pipeline', 'contatos', 'agenda', 'configuracoes', 'planejador', 'calendario', 'conexoes', 'equipes', 'plano'];
  for (const route of routes) {
    const response = await page.goto(`${base}/dashboard/${route}`);
    expect(response.status()).toBe(200);
    await expect(page.locator('.ws-content h1')).toBeVisible();
    await expect(page.getByText('Preparando seu workspace…')).toHaveCount(0);
  }
  await page.goto(`${base}/dashboard/pipeline`);
  await page.locator('.ws-column').nth(2).getByRole('button', { name: 'Adicionar oportunidade' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Nome', { exact: true }).fill('Contato de teste');
  await dialog.getByLabel('WhatsApp', { exact: true }).fill('11988887777');
  await dialog.getByLabel('Veículo de interesse').fill('Veículo de teste');
  await dialog.getByLabel('Valor da oportunidade (R$)').fill('100000');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.ws-column').nth(2).getByText('Contato de teste', { exact: true })).toBeVisible();
  await page.getByLabel('Etapa de Contato de teste').selectOption('Venda concluída');
  await page.reload();
  await expect(page.locator('.ws-column').nth(5).getByText('Contato de teste', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Contato de teste', exact: true }).click();
  await dialog.getByLabel('Nome', { exact: true }).fill('Contato atualizado');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Contato atualizado', exact: true })).toBeVisible();
  await page.goto(`${base}/dashboard/agentes`);
  await page.getByLabel('Nome do agente', { exact: true }).fill('Agente da loja teste');
  await page.getByRole('button', { name: 'Salvar configuração' }).click();
  await page.reload();
  await expect(page.getByLabel('Nome do agente', { exact: true })).toHaveValue('Agente da loja teste');
  await page.goto(`${base}/dashboard/agenda`);
  await page.getByRole('button', { name: 'Novo compromisso' }).click();
  await dialog.getByLabel('Título', { exact: true }).fill('Visita de teste');
  await dialog.getByLabel('Data e horário').fill('2026-09-22T14:30');
  await dialog.getByLabel('Conteúdo / descrição').fill('Confirmar veículo.');
  await dialog.getByRole('button', { name: 'Salvar', exact: true }).click();
  await expect(page.locator('.ws-agenda-list').getByText('Visita de teste', { exact: true })).toBeVisible();
  await page.goto(`${base}/dashboard/conexoes`);
  await page.getByRole('button', { name: 'Configurar instância' }).click();
  await dialog.getByLabel('URL da Evolution Go').fill('https://example.com');
  await dialog.getByLabel('Nome da instância').fill('minha-loja');
  await dialog.getByRole('button', { name: 'Salvar referência da instância' }).click();
  await expect(page.locator('.ws-connection-details')).toContainText('https://example.com · minha-loja');
  await page.reload();
  await expect(page.locator('.ws-connection-details')).toContainText('https://example.com · minha-loja');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}/dashboard`);
  await expect(page.getByText('Contatos na base', { exact: true })).toBeVisible();
  await page.screenshot({ path: '/tmp/zlo-dashboard-mobile.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Abrir navegação' }).click();
  await page.getByRole('navigation', { name: 'Navegação do dashboard' }).getByRole('link', { name: 'Agentes de IA' }).click();
  await expect(page.getByLabel('Nome do agente', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: '/tmp/zlo-agent-mobile.png', fullPage: true });
  const invalid = await page.goto(`${base}/dashboard/nao-existe`);
  expect(invalid.status()).toBe(404);
  expect(errors).toEqual([]);
  console.log('PASS: 14 routes, CRM create/edit/stage persistence, agent persistence, agenda creation, connection reference, mobile navigation/layout and invalid route. No browser errors.');
} finally {
  await browser.close();
}
