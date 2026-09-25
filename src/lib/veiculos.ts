import { fuels, transmissions, vehicleStatus } from '@/components/workspace/data';

export type CamposVeiculo = {
  marca: string; modelo: string; versao: string; ano_fabricacao: number; ano_modelo: number; km: number; preco: number;
  cor: string; combustivel: string; cambio: string; placa: string; status: string; descricao: string;
};

/** Regras do cadastro de veículo, usadas pelo painel e pela assistente do
 * WhatsApp. As mesmas estão nos checks da tabela; repetir aqui troca o erro
 * genérico do banco por uma mensagem que o lojista entende. */
export function normalizarVeiculo(v: CamposVeiculo): { ok: true; linha: CamposVeiculo } | { ok: false; erro: string } {
  const falha = (erro: string) => ({ ok: false as const, erro });
  const marca = v.marca.trim();
  const modelo = v.modelo.trim();
  const placa = v.placa.replace(/[^a-z0-9]/gi, '').toUpperCase();
  const ano = Math.trunc(v.ano_fabricacao);

  if (!marca || !modelo) return falha('Informe marca e modelo.');
  if (!(ano >= 1950 && ano <= 2100)) return falha('Ano de fabricação inválido.');
  if (v.ano_modelo !== ano && v.ano_modelo !== ano + 1) return falha('O ano-modelo deve ser o de fabricação ou o seguinte.');
  if (!(Number.isFinite(v.km) && v.km >= 0 && v.km <= 3_000_000)) return falha('Quilometragem inválida.');
  if (!(Number.isFinite(v.preco) && v.preco >= 0)) return falha('Preço inválido.');
  if (placa && !/^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(placa)) return falha('Placa inválida. Use o formato ABC1D23 ou ABC1234.');
  if (!(v.status in vehicleStatus) || !fuels.includes(v.combustivel) || !transmissions.includes(v.cambio)) return falha('Revise os campos do veículo.');

  return {
    ok: true,
    linha: {
      marca: marca.slice(0, 60),
      modelo: modelo.slice(0, 80),
      versao: v.versao.trim().slice(0, 120),
      ano_fabricacao: ano,
      ano_modelo: v.ano_modelo,
      km: Math.round(v.km),
      preco: v.preco,
      cor: v.cor.trim().slice(0, 40),
      combustivel: v.combustivel,
      cambio: v.cambio,
      placa,
      status: v.status,
      descricao: v.descricao.trim().slice(0, 4000),
    },
  };
}
