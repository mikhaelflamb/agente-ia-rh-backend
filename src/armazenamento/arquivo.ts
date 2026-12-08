import { copyFile, mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import {
  estadoSchema,
  estadoVazio,
  type ArmazenamentoEstado,
  type EstadoPersistido,
  type RegistroArmazenamento,
} from './armazenamento.js';

// Estado em arquivo JSON local. Gravação atômica: escreve no .tmp e renomeia por cima (queda no meio não corrompe).
// Arquivo ilegível não derruba a API: aviso no log, estado vazio e cópia em .corrompido (só a mais recente).

export class ArmazenamentoArquivo implements ArmazenamentoEstado {
  constructor(
    readonly caminho: string,
    private readonly registro: RegistroArmazenamento = console,
  ) {}

  async carregar(): Promise<EstadoPersistido> {
    let conteudo: string;
    try {
      conteudo = await readFile(this.caminho, 'utf8');
    } catch (erro) {
      // Primeira subida: ainda não há arquivo
      if ((erro as NodeJS.ErrnoException).code === 'ENOENT') return estadoVazio();
      this.registro.warn(`[estado] não foi possível ler ${this.caminho} (${String(erro)}); subindo com estado vazio`);
      return estadoVazio();
    }

    let dados: unknown;
    try {
      dados = JSON.parse(conteudo);
    } catch {
      return this.descartar('JSON inválido');
    }
    const resultado = estadoSchema.safeParse(dados);
    if (!resultado.success) return this.descartar('fora do formato');
    return resultado.data;
  }

  async salvar(estado: EstadoPersistido): Promise<void> {
    await mkdir(dirname(this.caminho), { recursive: true });
    const temporario = `${this.caminho}.tmp`;
    await writeFile(temporario, JSON.stringify(estado, null, 2), 'utf8');
    await rename(temporario, this.caminho);
  }

  /** Guarda o arquivo ruim em .corrompido (sobrescrevendo o anterior) e devolve o estado vazio */
  private async descartar(motivo: string): Promise<EstadoPersistido> {
    const copia = `${this.caminho}.corrompido`;
    try {
      await copyFile(this.caminho, copia);
    } catch {
      // Sem a cópia, o aviso ainda sai e a API sobe
    }
    this.registro.warn(`[estado] ${this.caminho} ${motivo}; cópia em ${copia}, subindo com estado vazio`);
    return estadoVazio();
  }
}
