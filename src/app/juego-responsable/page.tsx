import type { Metadata } from "next";

export const metadata: Metadata = { title: "Juego responsable", alternates: { canonical: "/juego-responsable" } };

export default function JuegoResponsable() {
  return (
    <article className="container-lf prose-lf max-w-3xl py-12">
      <h1 className="text-3xl font-extrabold text-brand-900">Juego responsable</h1>
      <p>El nombre es una broma; el tema no. Ludópatas Funcionales es un servicio de análisis para <b>mayores de 18 años</b> que entienden que apostar implica riesgo.</p>
      <h2>Nuestros compromisos</h2>
      <ul>
        <li>Hablamos de probabilidades, nunca de “apuestas seguras”, “fijas” o ganancias garantizadas.</li>
        <li>Publicamos todo el historial, incluidos los días malos.</li>
        <li>No dirigimos contenido ni publicidad a menores de edad.</li>
        <li>Puedes cancelar tu suscripción en un clic, en cualquier momento.</li>
      </ul>
      <h2>Reglas que te recomendamos</h2>
      <ul>
        <li>Define un presupuesto mensual que puedas perder completo sin afectar tus gastos.</li>
        <li>Usa un stake fijo (por ejemplo, 1% de tu banca por apuesta). Nunca persigas pérdidas.</li>
        <li>Un edge positivo es una ventaja de largo plazo; las rachas perdedoras son normales.</li>
        <li>No apuestes bajo efectos del alcohol, enojado o para recuperar dinero.</li>
      </ul>
      <h2>Señales de alerta</h2>
      <p>Si apuestas más de lo planeado, mientes sobre cuánto apuestas, pides prestado para apostar o el juego te genera ansiedad, detente y pide ayuda.</p>
      <h2>Dónde pedir ayuda en México</h2>
      <ul>
        <li><b>Línea de la Vida</b> (Comisión Nacional de Salud Mental y Adicciones): 800 911 2000, gratuita, 24 horas.</li>
        <li>Jugadores Anónimos México: grupos de apoyo presenciales y en línea.</li>
        <li>Las casas de apuestas con licencia en México ofrecen límites de depósito y autoexclusión: úsalos.</li>
      </ul>
      <p>Si quieres que bloqueemos tu cuenta de forma definitiva, escríbenos desde tu correo registrado y lo hacemos sin preguntas.</p>
    </article>
  );
}
