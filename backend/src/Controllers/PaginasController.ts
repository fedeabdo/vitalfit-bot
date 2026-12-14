import { Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';

// Páginas HTML sueltas que publican los admins desde el panel.
// Se guardan como <nombre>.html en PAGES_DIR, que en Docker es una carpeta
// del servidor compartida con el contenedor de nginx, que las sirve en /<nombre>.
const PAGES_DIR = process.env.PAGES_DIR || path.join(process.cwd(), 'paginas');

const MAX_BYTES = 2 * 1024 * 1024;

// minúsculas, números y guiones; sin guion al principio ni al final
const NOMBRE_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/;

// Rutas de la app y nombres que nginx o el navegador usan: no se pueden pisar.
const RESERVADOS = new Set([
  'login', 'unauthorized', 'mis-reservas', 'horarios', 'usuarios', 'paginas',
  'api', 'assets', 'static', 'index', 'favicon', 'robots', 'manifest',
]);

function validarNombre(nombre: unknown): string | null {
  if (typeof nombre !== 'string' || !NOMBRE_VALIDO.test(nombre)) {
    return 'El nombre solo puede tener minúsculas, números y guiones (máx. 60), sin guion al principio ni al final.';
  }
  if (RESERVADOS.has(nombre)) {
    return `"${nombre}" lo usa la app, elegí otro nombre.`;
  }
  return null;
}

function rutaDe(nombre: string) {
  return path.join(PAGES_DIR, `${nombre}.html`);
}

async function existe(p: string) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

export class PaginasController {
  static async listar(req: Request, res: Response) {
    try {
      await fs.mkdir(PAGES_DIR, { recursive: true });
      const archivos = (await fs.readdir(PAGES_DIR)).filter(f => f.endsWith('.html'));
      const paginas = await Promise.all(
        archivos.map(async f => {
          const st = await fs.stat(path.join(PAGES_DIR, f));
          return { nombre: f.slice(0, -5), actualizada: st.mtime.toISOString(), bytes: st.size };
        })
      );
      paginas.sort((a, b) => a.nombre.localeCompare(b.nombre));
      res.json(paginas);
    } catch (error) {
      console.error('Error listando páginas:', error);
      res.status(500).json({ error: 'No se pudieron leer las páginas' });
    }
  }

  // body: { nombre, html, reemplazar? }
  static async publicar(req: Request, res: Response) {
    const { nombre, html, reemplazar } = req.body || {};

    const errorNombre = validarNombre(nombre);
    if (errorNombre) {
      res.status(400).json({ error: errorNombre });
      return;
    }
    if (typeof html !== 'string' || !/<html|<body|<!doctype/i.test(html)) {
      res.status(400).json({ error: 'El archivo no parece una página HTML.' });
      return;
    }
    if (Buffer.byteLength(html, 'utf-8') > MAX_BYTES) {
      res.status(400).json({ error: 'La página pesa más de 2 MB. Si tiene imágenes, subilas aparte y enlazalas.' });
      return;
    }

    try {
      await fs.mkdir(PAGES_DIR, { recursive: true });
      const destino = rutaDe(nombre);
      if (!reemplazar && (await existe(destino))) {
        res.status(409).json({ error: `Ya existe una página /${nombre}. Usá "Reemplazar" para actualizarla.` });
        return;
      }
      // escribir a un temporal y renombrar, para que nunca se sirva a medio escribir
      const tmp = `${destino}.${process.pid}.tmp`;
      await fs.writeFile(tmp, html, 'utf-8');
      await fs.chmod(tmp, 0o644);
      await fs.rename(tmp, destino);
      console.log(`📄 Página /${nombre} ${reemplazar ? 'reemplazada' : 'publicada'} por ${req.user?.username}`);
      res.status(201).json({ nombre, url: `/${nombre}` });
    } catch (error) {
      console.error('Error guardando página:', error);
      res.status(500).json({ error: 'No se pudo guardar la página' });
    }
  }

  static async borrar(req: Request, res: Response) {
    const { nombre } = req.params;
    if (validarNombre(nombre)) {
      res.status(400).json({ error: 'Nombre inválido' });
      return;
    }
    try {
      await fs.unlink(rutaDe(nombre));
      console.log(`🗑️ Página /${nombre} borrada por ${req.user?.username}`);
      res.sendStatus(204);
    } catch (error: any) {
      if (error?.code === 'ENOENT') {
        res.status(404).json({ error: 'Esa página no existe' });
        return;
      }
      console.error('Error borrando página:', error);
      res.status(500).json({ error: 'No se pudo borrar la página' });
    }
  }
}
