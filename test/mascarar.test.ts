import { describe, expect, it } from 'vitest';
import { mascararDadosPessoais } from '../src/seguranca/mascarar.js';

// Máscara de CPF, telefone e datas no texto do colaborador (log, lacunas e Claude)

describe('mascararDadosPessoais', () => {
  it.each([
    ['meu cpf é 123.456.789-09', 'meu cpf é [CPF]'],
    ['CPF: 123.456', 'CPF: [CPF]'],
    ['o cpf começa com 456', 'o cpf começa com [CPF]'],
    ['segue 123.456.789-09 para conferir', 'segue [CPF] para conferir'],
    ['123456789-09', '[CPF]'],
    ['os primeiros são 123.456', 'os primeiros são [CPF]'],
  ])('CPF: "%s"', (texto, esperado) => {
    expect(mascararDadosPessoais(texto)).toBe(esperado);
  });

  it.each([
    ['meu número é (62) 99999-1234', 'meu número é [TELEFONE]'],
    ['liga no 62 9 9999-1234', 'liga no [TELEFONE]'],
    ['+55 62 999991234', '[TELEFONE]'],
    ['fixo 3333-4444', 'fixo [TELEFONE]'],
    // 11 dígitos sem pontuação podem ser CPF ou celular: saem como telefone
    ['12345678909', '[TELEFONE]'],
  ])('telefone: "%s"', (texto, esperado) => {
    expect(mascararDadosPessoais(texto)).toBe(esperado);
  });

  it.each([
    ['nasci em 25/12/1980', 'nasci em [DATA]'],
    ['25-12-1980', '[DATA]'],
    ['25.12.1980', '[DATA]'],
    ['faltei dia 05/03', 'faltei dia [DATA]'],
    ['admissão em 05/03/24', 'admissão em [DATA]'],
  ])('data: "%s"', (texto, esperado) => {
    expect(mascararDadosPessoais(texto)).toBe(esperado);
  });

  it.each([
    'quantos dias de férias tenho?',
    'o VA é R$ 600?',
    'o desconto é de R$ 1.500,00?',
    'o teto é R$ 150.000',
    'posso vender 10 dias?',
    'são 44 horas semanais?',
    'como funciona o 1/3 de férias?',
    'o ciclo 2024-2025 já fechou?',
    'recebo 100 reais de VT?',
    'o VA cai em 30 dias?',
  ])('sem dado pessoal, não muda: "%s"', (texto) => {
    expect(mascararDadosPessoais(texto)).toBe(texto);
  });
});
