"use client";
import Script from "next/script";
import { useEffect, useState } from "react";

const KEY = "lf_consent";

/** Píxeles de Meta/TikTok y GA4 solo tras consentimiento (LFPDPPP y buenas prácticas de plataformas). */
export function Analytics({ meta, tiktok, ga4 }: { meta?: string; tiktok?: string; ga4?: string }) {
  const [consent, setConsent] = useState<"yes" | "no" | null>(null);
  useEffect(() => {
    const v = localStorage.getItem(KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConsent(v === "yes" || v === "no" ? v : null);
  }, []);
  const any = meta || tiktok || ga4;
  if (!any) return null;
  const decide = (v: "yes" | "no") => { localStorage.setItem(KEY, v); setConsent(v); };

  return (
    <>
      {consent === null && (
        <div className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-brand-100 bg-white p-4 text-sm shadow-lg">
          <p>Usamos cookies de medición para saber qué anuncios funcionan. Nada se vende a terceros.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => decide("yes")} className="btn-primary !py-1.5 text-sm">Aceptar</button>
            <button onClick={() => decide("no")} className="btn-ghost !py-1.5 text-sm">Solo necesarias</button>
          </div>
        </div>
      )}
      {consent === "yes" && meta && (
        <Script id="meta-pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${meta}');fbq('track','PageView');`}</Script>
      )}
      {consent === "yes" && tiktok && (
        <Script id="tiktok-pixel" strategy="afterInteractive">{`!function(w,d,t){w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie"];ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.load=function(e,n){var i="https://analytics.tiktok.com/i18n/pixel/events.js";ttq._i=ttq._i||{};ttq._i[e]=[];ttq._i[e]._u=i;ttq._t=ttq._t||{};ttq._t[e]=+new Date;ttq._o=ttq._o||{};ttq._o[e]=n||{};var o=document.createElement("script");o.type="text/javascript";o.async=!0;o.src=i+"?sdkid="+e+"&lib="+t;var a=document.getElementsByTagName("script")[0];a.parentNode.insertBefore(o,a)};ttq.load('${tiktok}');ttq.page();}(window,document,'ttq');`}</Script>
      )}
      {consent === "yes" && ga4 && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga4}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4}');`}</Script>
        </>
      )}
    </>
  );
}
