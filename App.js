import React, { useRef, useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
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

SplashScreen.preventAutoHideAsync();

function isColorDark(hex) {
  const c = hex.replace('#', '');
  const r = parseInt(c.substring(0,2), 16);
  const g = parseInt(c.substring(2,4), 16);
  const b = parseInt(c.substring(4,6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5;
}

export default function App() {
  const webviewRef = useRef(null);
  const [loading, setLoading]         = useState(true);
  const [canGoBack, setCanGoBack]     = useState(false);
  const [appReady, setAppReady]       = useState(false);
  const [statusColor, setStatusColor] = useState('#667eea');
  const [isDark, setIsDark]           = useState(true);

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

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    (async () => {
      try {
        await NavigationBar.setBackgroundColorAsync(statusColor);
        await NavigationBar.setButtonStyleAsync(isDark ? 'light' : 'dark');
      } catch (e) {}
    })();
  }, [statusColor, isDark]);

  const onWebViewLoad = async () => {
    setLoading(false);
    if (!appReady) {
      setAppReady(true);
      await SplashScreen.hideAsync();
    }
  };

  const injectedJS = `
    (function() {
      var lastTouchEnd = 0;
      document.addEventListener('touchend', function(e) {
        var now = Date.now();
        if (now - lastTouchEnd <= 300) e.preventDefault();
        lastTouchEnd = now;
      }, false);

      function getComputedBg(el) {
        while (el) {
          var bg = window.getComputedStyle(el).backgroundColor;
          if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
          el = el.parentElement;
        }
        return null;
      }

      function rgbToHex(rgb) {
        var match = rgb.match(/\\d+/g);
        if (!match || match.length < 3) return null;
        return '#' + match.slice(0,3).map(function(x) {
          return ('0' + parseInt(x).toString(16)).slice(-2);
        }).join('');
      }

      function detectTopColor() {
        var meta = document.querySelector('meta[name="theme-color"]');
        if (meta && meta.content && meta.content.startsWith('#')) return meta.content;
        var topEl = document.elementFromPoint(window.innerWidth / 2, 10);
        if (topEl) {
          var bg = getComputedBg(topEl);
          if (bg) { var hex = rgbToHex(bg); if (hex) return hex; }
        }
        var bodyBg = window.getComputedStyle(document.body).backgroundColor;
        if (bodyBg && bodyBg !== 'rgba(0, 0, 0, 0)') return rgbToHex(bodyBg);
        return '#667eea';
      }

      function sendColor() {
        var color = detectTopColor();
        if (color && window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'themeColor', color: color }));
        }
      }

      sendColor();
      setTimeout(sendColor, 500);
      setTimeout(sendColor, 1500);

      var observer = new MutationObserver(function() { setTimeout(sendColor, 100); });
      observer.observe(document.documentElement, {
        childList: true, subtree: true, attributes: true,
        attributeFilter: ['content', 'style', 'class']
      });

      true;
    })();
  `;

  const onMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'themeColor' && data.color) {
        setStatusColor(data.color);
        setIsDark(isColorDark(data.color));
      }
    } catch (e) {}
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={[styles.safeTop, { backgroundColor: statusColor }]} edges={['top']} />

      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={statusColor}
        translucent={false}
      />

      <View style={styles.container}>
        <WebView
          ref={webviewRef}
          source={{ uri: APP_URL }}
          style={styles.webview}
          injectedJavaScript={injectedJS}
          onLoad={onWebViewLoad}
          onMessage={onMessage}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            // Ignorar erros de about:blank e HTTP — redirecionar silenciosamente
            if (
              !nativeEvent.url ||
              nativeEvent.url === 'about:blank' ||
              nativeEvent.url === '' ||
              nativeEvent.url.startsWith('http://')
            ) {
              setLoading(true); // mostrar loading para esconder o flash de erro
              setTimeout(() => {
                webviewRef.current?.loadUrl
                  ? webviewRef.current.loadUrl(APP_URL)
                  : webviewRef.current?.reload();
              }, 100);
              return;
            }
            setLoading(false);
            SplashScreen.hideAsync();
          }}
          onNavigationStateChange={(navState) => {
            setCanGoBack(navState.canGoBack);
            // Mostrar loading durante navegação para esconder flashes
            if (navState.loading) {
              setLoading(true);
            } else {
              setLoading(false);
            }
            // Redirecionar HTTP para HTTPS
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

        {loading && (
          <View style={[styles.loadingOverlay, { backgroundColor: statusColor }]}>
            <ActivityIndicator size="large" color={isDark ? '#ffffff' : '#333333'} />
          </View>
        )}
      </View>

      <SafeAreaView style={[styles.safeBottom, { backgroundColor: statusColor }]} edges={['bottom']} />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeTop:    { flex: 0 },
  safeBottom: { flex: 0 },
  container:  { flex: 1, backgroundColor: '#f2f2f7' },
  webview:    { flex: 1 },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
});