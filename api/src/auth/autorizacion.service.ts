import { ForbiddenException, HttpException, Injectable } from '@nestjs/common';
import { DataSource, IsNull, Not } from 'typeorm';
import { claveCorrecta } from './claves.js';
import type { Sesion } from './usuario-actual.js';
import { Usuario } from './usuario.entity.js';

const MAX_FALLOS = 5;
const ESPERA = 5 * 60_000;

/** Descuentos y anulaciones necesitan el PIN de un administrador. */
@Injectable()
export class AutorizacionService {
  /** En memoria: sirve para un solo proceso de la API. */
  private readonly fallos = new Map<string, { cuantos: number; hasta: number }>();

  constructor(private readonly db: DataSource) {}

  /** Devuelve quién autorizó. */
  async exigir(pin: string | undefined, sesion: Sesion): Promise<string> {
    const previo = this.fallos.get(sesion.usuario);
    const vigente = previo && previo.hasta > Date.now() ? previo : { cuantos: 0, hasta: 0 };
    if (vigente.cuantos >= MAX_FALLOS) {
      throw new HttpException('Demasiados PIN incorrectos. Espera 5 minutos.', 429);
    }

    const admins = await this.db.manager.findBy(Usuario, { rol: 'admin', pinHash: Not(IsNull()) });
    const autoriza = pin && admins.find((a) => claveCorrecta(pin, a.pinHash!));
    if (!autoriza) {
      if (pin) this.fallos.set(sesion.usuario, { cuantos: vigente.cuantos + 1, hasta: Date.now() + ESPERA });
      throw new ForbiddenException(pin ? 'PIN incorrecto' : 'Necesitas el PIN de un administrador');
    }
    this.fallos.delete(sesion.usuario);
    return autoriza.usuario;
  }
}
