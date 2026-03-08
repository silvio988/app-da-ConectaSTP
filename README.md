# Eupago App — React Native + Expo

App mobile para o sistema Eupago. WebView do site ge.sjsql.org com splash screen e notificações push.

## Instalação

```bash
# 1. Entra na pasta
cd eupago-app

# 2. Instala dependências
npm install

# 3. Inicia o app
npx expo start
```

Depois lê o QR code com o **Expo Go** no telemóvel.

---

## Imagens necessárias (pasta /assets)

Cria a pasta `assets/` e coloca estas imagens:

| Ficheiro | Tamanho | Para quê |
|---|---|---|
| `icon.png` | 1024×1024 | Ícone da app |
| `splash.png` | 1284×2778 | Splash screen |
| `adaptive-icon.png` | 1024×1024 | Ícone Android |
| `notification-icon.png` | 96×96 (branco s/ fundo) | Ícone notificação |
| `favicon.png` | 32×32 | Web |

> Podes usar o mesmo logo em todos — o Expo redimensiona automaticamente.

---

## Build para produção (APK/AAB)

```bash
# Instalar EAS CLI
npm install -g eas-cli

# Login na conta Expo
eas login

# Configurar projeto (só uma vez)
eas build:configure

# Build Android (APK para testar)
eas build --platform android --profile preview

# Build Android (AAB para Play Store)
eas build --platform android --profile production
```

---

## Notificações Push

O Push Token é gerado automaticamente ao abrir a app.
Para enviar notificações do servidor PHP:

```php
function enviarNotificacaoPush(string $pushToken, string $titulo, string $mensagem, array $data = []): void {
    $payload = json_encode([
        'to'      => $pushToken,
        'title'   => $titulo,
        'body'    => $mensagem,
        'data'    => $data,
        'sound'   => 'default',
        'badge'   => 1,
    ]);

    $ch = curl_init('https://exp.host/--/api/v2/push/send');
    curl_setopt_array($ch, [
        CURLOPT_POST           => true,
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_HTTPHEADER     => [
            'Content-Type: application/json',
            'Accept: application/json',
        ],
    ]);
    $response = curl_exec($ch);
    curl_close($ch);
    error_log("Push enviado: $response");
}

// Exemplo de uso no webhook-iban.php após receber depósito:
// enviarNotificacaoPush($user['push_token'], '💶 Depósito recebido!', "+$amount EUR na tua conta");
```

---

## Estrutura do projeto

```
eupago-app/
├── App.js              ← Componente principal (WebView)
├── app.json            ← Configuração Expo
├── package.json        ← Dependências
├── babel.config.js     ← Babel
└── assets/
    ├── icon.png
    ├── splash.png
    ├── adaptive-icon.png
    └── notification-icon.png
```
"# app-da-ConectaSTP" 
