// app/+html.tsx — Root HTML Layout for Web Production Optimizations
import { ScrollViewStyleReset } from "expo-router/html";
import React from "react";
import { AnimatedXoetLogo } from "../components/ui/AnimatedXoetLogo";

export default function HTML({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />

        {/* Primary SEO Meta Tags */}
        <title>XO Ethiopia - Play Tic-Tac-Toe for Real Money</title>
        <meta name="title" content="XO Ethiopia - Play Tic-Tac-Toe for Real Money" />
        <meta name="description" content="Play Tic-Tac-Toe for real money on XO Ethiopia. Join tournaments, play with friends, and win cash prizes daily! Easy withdrawals via Telebirr." />

        {/* PWA & Theme Color */}
        <meta name="theme-color" content="#0a0a14" />
        <link rel="manifest" href="/manifest.json" />
        <link rel="shortcut icon" href="/favicon.png" />

        {/* Apple & Modern PWA Meta Tags */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="XO ET" />

        {/* Optimized Fonts Preconnect with swap display for LCP & FCP boost */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@400;500;600;700;800;900&display=swap"
        />

        {/* Scroll View Style Reset for proper React Native Web behavior */}
        <ScrollViewStyleReset />

        {/* Static Stylesheet Injection to avoid layout shift and runtime DOM overhead */}
        <style
          dangerouslySetInnerHTML={{
            __html: `
              html, body, #root {
                background-color: #060614;
                margin: 0;
                padding: 0;
                max-width: 100vw !important;
                overflow-x: hidden !important;
                font-family: 'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
              }

              #xoet-static-loader {
                position: fixed;
                inset: 0;
                z-index: 2147483647;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                background: #060614;
              }
              
              /* Reset input focus borders globally to prevent awkward inner borders on React Native Web */
              input, textarea, select {
                outline: none !important;
                -webkit-tap-highlight-color: transparent !important;
              }
              input:focus, textarea:focus, select:focus {
                outline: none !important;
                box-shadow: none !important;
                border-color: transparent !important;
              }
              *:focus-visible {
                outline: none !important;
              }
              
              /* Premium scrollbars */
              [data-scrollbar="custom"]::-webkit-scrollbar {
                width: 6px;
                height: 6px;
              }
              [data-scrollbar="custom"]::-webkit-scrollbar-track {
                background: rgba(255, 255, 255, 0.02);
                border-radius: 8px;
              }
              [data-scrollbar="custom"]::-webkit-scrollbar-thumb {
                background: rgba(255, 255, 255, 0.15);
                border-radius: 8px;
              }
              [data-scrollbar="custom"]::-webkit-scrollbar-thumb:hover {
                background: rgba(129, 236, 255, 0.4);
              }
            `,
          }}
        />

        {/* Guard against aria-hidden retained focus warning in Chromium (synchronous pre-attribute blur + observer fallback) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              if (typeof Element !== 'undefined' && Element.prototype && Element.prototype.setAttribute) {
                var __xoetOrigSetAttr = Element.prototype.setAttribute;
                Element.prototype.setAttribute = function(name, value) {
                  try {
                    if (name === 'aria-hidden' && value === 'true') {
                      var active = document.activeElement;
                      if (active && active !== document.body && this.contains(active) && typeof active.blur === 'function') {
                        active.blur();
                      }
                    }
                  } catch (_) {}
                  return __xoetOrigSetAttr.apply(this, arguments);
                };
              }
              if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
                var __isFontTimeout = function(val) {
                  if (!val) return false;
                  var msg = String(val.message || val);
                  var stack = String(val.stack || '');
                  return msg.indexOf('timeout exceeded') !== -1 || msg.indexOf('fontfaceobserver') !== -1 || stack.indexOf('fontfaceobserver') !== -1;
                };
                window.addEventListener('unhandledrejection', function(e) {
                  if (__isFontTimeout(e && e.reason)) {
                    e.preventDefault();
                    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                  }
                }, true);
                window.addEventListener('error', function(e) {
                  if (__isFontTimeout(e && (e.error || e.message))) {
                    e.preventDefault();
                    if (e.stopImmediatePropagation) e.stopImmediatePropagation();
                  }
                }, true);
              }
            `,
          }}
        />
      </head>
      <body suppressHydrationWarning>
        <div id="xoet-static-loader" role="status" aria-label="Loading XO Ethiopia">
          <AnimatedXoetLogo maxWidth={240} />
        </div>
        {children}
      </body>
    </html>
  );
}
