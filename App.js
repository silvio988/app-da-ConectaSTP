import React, { useRef, useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  BackHandler,
  Platform,
  StatusBar,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { SafeAreaView, SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as NavigationBar from 'expo-navigation-bar';

const APP_URL = 'https://sjwebs.org';

const USER_AGENT = Platform.OS === 'android'
  ? 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36'
  : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

// Cores fixas por tema
const THEME = {
  light: {
    bar:        '#ffffff',
    barStyle:   'dark-content',
    navBtn:     'dark',
    bg:         '#f2f2f7',
    offlineBg:  '#ffffff',
    offlineText:'#1a1a2e',
    offlineSub: '#6b7280',
    btnBg:      '#667eea',
    btnText:    '#ffffff',
  },
  dark: {
    bar:        '#0d1117',
    barStyle:   'light-content',
    navBtn:     'light',
    bg:         '#0d1117',
    offlineBg:  '#0d1117',
    offlineText:'#f0f6fc',
    offlineSub: '#8b949e',
    btnBg:      '#667eea',
    btnText:    '#ffffff',
  },
};

SplashScreen.preventAutoHideAsync();

export default function App() {
  const [siteTheme, setSiteTheme] = useState('light');
  const theme = THEME[siteTheme];

  const webviewRef   = useRef(null);
  const [loading, setLoading]     = useState(true);
  const [canGoBack, setCanGoBack] = useState(false);
  const [appReady, setAppReady]   = useState(false);
  const [offline, setOffline]     = useState(false);

  // Navigation bar Android
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    (async () => {
      try {
        await NavigationBar.setBackgroundColorAsync(theme.bar);
        await NavigationBar.setButtonStyleAsync(theme.navBtn);
      } catch (e) {}
    })();
  }, [theme]);

  // Botão voltar Android
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const handler = () => {
      if (canGoBack && webviewRef.current) {
        webviewRef.current.goBack();
        return true;
      }
      return false;
    };
    const sub = BackHandler.addEventListener('hardwareBackPress', handler);
    return () => sub.remove();
  }, [canGoBack]);

  const onWebViewLoad = async () => {
    setLoading(false);
    setOffline(false);
    if (!appReady) {
      setAppReady(true);
      await SplashScreen.hideAsync();
    }
  };

  const onMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'siteTheme') {
        setSiteTheme(data.theme);
      }
    } catch (e) {}
  };

  const tryAgain = () => {
    setOffline(false);
    setLoading(true);
    webviewRef.current?.reload();
  };

  const injectedJS = `
    (function() {
      // Prevenir zoom duplo toque
      var lastTouchEnd = 0;
      document.addEventListener('touchend', function(e) {
        var now = Date.now();
        if (now - lastTouchEnd <= 300) e.preventDefault();
        lastTouchEnd = now;
      }, false);

      // Detetar tema do site (data-theme, class, ou prefers-color-scheme do site)
      function detectSiteTheme() {
        var html = document.documentElement;
        var body = document.body;

        // 1. data-theme="dark" no html ou body
        if (html.getAttribute('data-theme') === 'dark') return 'dark';
        if (body.getAttribute('data-theme') === 'dark') return 'dark';

        // 2. classe "dark" no html ou body
        if (html.classList.contains('dark')) return 'dark';
        if (body.classList.contains('dark')) return 'dark';

        // 3. cor de fundo escura do body
        var bg = window.getComputedStyle(body).backgroundColor;
        var match = bg.match(/\d+/g);
        if (match && match.length >= 3) {
          var luminance = (0.299 * match[0] + 0.587 * match[1] + 0.114 * match[2]) / 255;
          if (luminance < 0.4) return 'dark';
        }

        return 'light';
      }

      function sendTheme() {
        var theme = detectSiteTheme();
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'siteTheme', theme: theme }));
        }
      }

      sendTheme();
      setTimeout(sendTheme, 500);
      setTimeout(sendTheme, 1500);

      // Observar mudanças de tema no site
      var observer = new MutationObserver(function() { setTimeout(sendTheme, 100); });
      observer.observe(document.documentElement, {
        attributes: true, attributeFilter: ['data-theme', 'class']
      });
      observer.observe(document.body, {
        attributes: true, attributeFilter: ['data-theme', 'class']
      });

      true;
    })();
  `;

  return (
    <SafeAreaProvider>
      {/* Barra superior */}
      <SafeAreaView style={[styles.safeTop, { backgroundColor: theme.bar }]} edges={['top']} />

      <StatusBar
        barStyle={theme.barStyle}
        backgroundColor={theme.bar}
        translucent={false}
      />

      <View style={[styles.container, { backgroundColor: theme.bg }]}>

        {/* WebView — sempre montado para manter sessão */}
        <WebView
          ref={webviewRef}
          source={{ uri: APP_URL }}
          style={[styles.webview, offline && styles.hidden]}
          injectedJavaScript={injectedJS}
          onLoad={onWebViewLoad}
          onMessage={onMessage}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            if (
              !nativeEvent.url ||
              nativeEvent.url === 'about:blank' ||
              nativeEvent.url === ''
            ) {
              setLoading(true);
              setTimeout(() => webviewRef.current?.reload(), 100);
              return;
            }
            // Erro real — provavelmente sem internet
            setLoading(false);
            setOffline(true);
            if (!appReady) {
              setAppReady(true);
              SplashScreen.hideAsync();
            }
          }}
          onHttpError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            if (nativeEvent.statusCode >= 500) {
              setOffline(true);
            }
          }}
          onNavigationStateChange={(navState) => {
            setCanGoBack(navState.canGoBack);
            if (!navState.loading) setLoading(false);
            if (navState.url?.startsWith('http://') && !navState.url?.startsWith('http://localhost')) {
              const httpsUrl = navState.url.replace('http://', 'https://');
              webviewRef.current?.injectJavaScript(`window.location.replace('${httpsUrl}');`);
            }
          }}
          userAgent={USER_AGENT}
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          domStorageEnabled={true}
          javaScriptEnabled={true}
          allowsInlineMediaPlayback={true}
          bounces={false}
          overScrollMode="never"
          allowsBackForwardNavigationGestures={true}
          cacheEnabled={true}
          originWhitelist={['*']}
        />

        {/* Loading overlay */}
        {loading && !offline && (
          <View style={[styles.loadingOverlay, { backgroundColor: theme.bg }]}>
            <ActivityIndicator size="large" color="#667eea" />
          </View>
        )}

        {/* Ecrã sem internet */}
        {offline && (
          <View style={[styles.offlineContainer, { backgroundColor: theme.offlineBg }]}>
            <Text style={styles.offlineEmoji}>📡</Text>
            <Text style={[styles.offlineTitle, { color: theme.offlineText }]}>
              Sem ligação à internet
            </Text>
            <Text style={[styles.offlineSub, { color: theme.offlineSub }]}>
              Verifica a tua ligação Wi-Fi ou dados móveis e tenta novamente.
            </Text>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: theme.btnBg }]}
              onPress={tryAgain}
              activeOpacity={0.8}
            >
              <Text style={[styles.retryText, { color: theme.btnText }]}>
                🔄  Tentar novamente
              </Text>
            </TouchableOpacity>
          </View>
        )}

      </View>

      {/* Barra inferior */}
      <SafeAreaView style={[styles.safeBottom, { backgroundColor: theme.bar }]} edges={['bottom']} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeTop:    { flex: 0 },
  safeBottom: { flex: 0 },
  container:  { flex: 1 },
  webview:    { flex: 1 },
  hidden:     { width: 0, height: 0, opacity: 0 },

  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // ── Ecrã offline ──────────────────────────────────────────
  offlineContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  offlineEmoji: {
    fontSize: 64,
    marginBottom: 24,
  },
  offlineTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  offlineSub: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 36,
  },
  retryBtn: {
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 50,
    shadowColor: '#667eea',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  retryText: {
    fontSize: 16,
    fontWeight: '700',
  },
});