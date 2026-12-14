import { useRef, useState } from 'react';
import Font from 'react-font';
import { FaExternalLinkAlt, FaSyncAlt, FaTrash } from 'react-icons/fa';

import styles from '../css/Paginas.module.css';
import ConfirmModal from '../components/ConfirmModal';
import {
  mensajeDeError,
  useBorrarPagina,
  usePaginas,
  usePublicarPagina,
} from '../hooks/usePaginas';

const DOMINIO = 'vitalfit.uy';

// "Evaluación Postural.html" -> "evaluacion-postural"
const aNombre = (texto: string) =>
  texto
    .replace(/\.html?$/i, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, 60);

const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-UY', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

type Aviso = { tipo: 'ok' | 'error'; texto: string } | null;

export default function Paginas() {
  const { data: paginas, isLoading, isError, error } = usePaginas();
  const publicar = usePublicarPagina();
  const borrar = useBorrarPagina();

  const [nombre, setNombre] = useState('');
  const [archivo, setArchivo] = useState<File | null>(null);
  const [aviso, setAviso] = useState<Aviso>(null);
  const [aBorrar, setABorrar] = useState<string | null>(null);
  const [aReemplazar, setAReemplazar] = useState<string | null>(null);

  const inputArchivo = useRef<HTMLInputElement>(null);
  const inputReemplazo = useRef<HTMLInputElement>(null);

  const elegirArchivo = (f: File | null) => {
    setArchivo(f);
    setAviso(null);
    if (f && !nombre) setNombre(aNombre(f.name));
  };

  const subir = async (nombrePagina: string, f: File, reemplazar: boolean) => {
    setAviso(null);
    try {
      const html = await f.text();
      const r = await publicar.mutateAsync({ nombre: nombrePagina, html, reemplazar });
      setAviso({
        tipo: 'ok',
        texto: `${reemplazar ? 'Actualizada' : 'Publicada'}: ${DOMINIO}${r.url}`,
      });
      return true;
    } catch (e) {
      setAviso({ tipo: 'error', texto: mensajeDeError(e) });
      return false;
    }
  };

  const handlePublicar = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = nombre.replace(/-+$/, '');
    if (!n || !archivo) {
      setAviso({ tipo: 'error', texto: 'Poné un nombre y elegí el archivo .html' });
      return;
    }
    if (await subir(n, archivo, false)) {
      setNombre('');
      setArchivo(null);
      if (inputArchivo.current) inputArchivo.current.value = '';
    }
  };

  const handleReemplazo = async (f: File | null) => {
    if (f && aReemplazar) await subir(aReemplazar, f, true);
    setAReemplazar(null);
    if (inputReemplazo.current) inputReemplazo.current.value = '';
  };

  const handleConfirmBorrar = (n: string | null) => {
    if (!n) return;
    borrar.mutate(n, {
      onSuccess: () => setAviso({ tipo: 'ok', texto: `Se borró /${n}` }),
      onError: (e) => setAviso({ tipo: 'error', texto: mensajeDeError(e) }),
      onSettled: () => setABorrar(null),
    });
  };

  return (
    <div className={styles.fullPage}>
      <div className={styles.container}>
        <Font family="Lilita One">
          <h2 className={styles.titulo}>PÁGINAS</h2>
        </Font>

        <form className={styles.form} onSubmit={handlePublicar}>
          <h3>Publicar página nueva</h3>

          <label className={styles.campo}>
            <span>Dirección</span>
            <div className={styles.url}>
              <span className={styles.prefijo}>{DOMINIO}/</span>
              <input
                type="text"
                value={nombre}
                placeholder="evaluacion-postural"
                onChange={(e) => setNombre(aNombre(e.target.value))}
                maxLength={60}
              />
            </div>
          </label>

          <label className={styles.campo}>
            <span>Archivo HTML</span>
            <input
              ref={inputArchivo}
              type="file"
              accept=".html,.htm,text/html"
              onChange={(e) => elegirArchivo(e.target.files?.[0] ?? null)}
            />
          </label>

          <button type="submit" className={styles.botonPrincipal} disabled={publicar.isPending}>
            {publicar.isPending ? 'Publicando…' : 'Publicar'}
          </button>

          {aviso && (
            <p className={aviso.tipo === 'ok' ? styles.avisoOk : styles.avisoError}>{aviso.texto}</p>
          )}
        </form>

        <h3 className={styles.subtitulo}>Páginas publicadas</h3>
        {isLoading && <p className={styles.vacio}>Cargando…</p>}
        {isError && <p className={styles.avisoError}>{mensajeDeError(error)}</p>}
        {paginas && paginas.length === 0 && (
          <p className={styles.vacio}>Todavía no hay páginas publicadas.</p>
        )}

        <ul className={styles.lista}>
          {paginas?.map((p) => (
            <li key={p.nombre} className={styles.item}>
              <div className={styles.info}>
                <strong>/{p.nombre}</strong>
                <small>Actualizada {fecha(p.actualizada)}</small>
              </div>
              <div className={styles.acciones}>
                <a
                  href={`/${p.nombre}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.accion}
                  title="Ver"
                >
                  <FaExternalLinkAlt /> <span>Ver</span>
                </a>
                <button
                  type="button"
                  className={styles.accion}
                  title="Subir una versión nueva con el mismo link"
                  disabled={publicar.isPending}
                  onClick={() => {
                    setAReemplazar(p.nombre);
                    inputReemplazo.current?.click();
                  }}
                >
                  <FaSyncAlt /> <span>Reemplazar</span>
                </button>
                <button
                  type="button"
                  className={`${styles.accion} ${styles.peligro}`}
                  title="Borrar"
                  onClick={() => setABorrar(p.nombre)}
                >
                  <FaTrash />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <input
          ref={inputReemplazo}
          type="file"
          accept=".html,.htm,text/html"
          hidden
          onChange={(e) => handleReemplazo(e.target.files?.[0] ?? null)}
        />
      </div>

      {aBorrar && (
        <ConfirmModal
          textoAConfirmar={`¿Borrar la página /${aBorrar}? El link deja de funcionar.`}
          value={aBorrar}
          onSelect={handleConfirmBorrar}
          onClose={() => setABorrar(null)}
        />
      )}
    </div>
  );
}
