package br.clube.encaixe;
import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.nio.charset.StandardCharsets;
import java.util.Enumeration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

public final class Jogo extends Activity {
  private static final int PORT = 48521;
  private WebView jogo;
  private volatile DatagramSocket socket;
  private volatile boolean active = false;
  private volatile String latestPayload = "";
  private final ConcurrentHashMap<InetAddress, Long> peers = new ConcurrentHashMap<>();
  private final ConcurrentHashMap<InetAddress, Long> lastReply = new ConcurrentHashMap<>();
  private ScheduledExecutorService scheduler;

  public final class LanBridge {
    @JavascriptInterface
    public boolean isAvailable() { return true; }

    @JavascriptInterface
    public void applyUpdate() {
      WebView wv = jogo;
      if (wv != null) wv.post(() -> { if (jogo != null) carregarJogo(); });
    }

    @JavascriptInterface
    public void sync(final String payload, final boolean requestReply) {
      if (payload != null && payload.length() <= 7500) {
        latestPayload = payload;
      }
      final String msg = latestPayload;
      if (msg == null || msg.isEmpty()) return;
      Thread tx = new Thread(() -> {
        if (socket == null) {
          try { Thread.sleep(150); } catch (Throwable ignored) {}
        }
        broadcastPacket(msg, requestReply);
      }, "encaixe-tx");
      tx.setDaemon(true);
      tx.start();
    }
  }

  @Override public void onCreate(Bundle state) {
    super.onCreate(state);
    int papel = Color.rgb(251, 248, 235);
    try {
      getWindow().setStatusBarColor(papel);
      getWindow().setNavigationBarColor(papel);
      getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
    } catch (Throwable ignored) {}
    jogo = new WebView(this);
    jogo.setBackgroundColor(papel);
    WebSettings s = jogo.getSettings();
    s.setJavaScriptEnabled(true);
    s.setDomStorageEnabled(true);
    s.setAllowFileAccess(false);
    s.setAllowContentAccess(false);
    s.setBlockNetworkLoads(true);
    jogo.addJavascriptInterface(new LanBridge(), "EncaixeWifi");
    setContentView(jogo);
    carregarJogo();
    verificarAtualizacao();
  }

  // ===== Atualizacao automatica pelo GitHub Pages =====
  private static final String BASE = "https://appassets.androidplatform.net/";
  private static final int MAX_HTML = 3 * 1024 * 1024;

  private static byte[] lerTudo(InputStream in, int limite) throws IOException {
    ByteArrayOutputStream buf = new ByteArrayOutputStream();
    byte[] bytes = new byte[8192];
    int n, total = 0;
    while ((n = in.read(bytes)) != -1) {
      total += n;
      if (total > limite) throw new IOException("grande demais");
      buf.write(bytes, 0, n);
    }
    return buf.toByteArray();
  }

  private String lerAsset(String nome, String padrao) {
    try (InputStream in = getAssets().open(nome)) {
      return new String(lerTudo(in, MAX_HTML), StandardCharsets.UTF_8).trim();
    } catch (Throwable t) { return padrao; }
  }

  private int versaoEmbutida() {
    try { return Integer.parseInt(lerAsset("versao.txt", "0")); } catch (Throwable t) { return 0; }
  }

  private int versaoBaixada() {
    try {
      java.io.File f = new java.io.File(getFilesDir(), "versao-remota.txt");
      if (!f.exists()) return 0;
      try (InputStream in = new java.io.FileInputStream(f)) {
        return Integer.parseInt(new String(lerTudo(in, 64), StandardCharsets.UTF_8).trim());
      }
    } catch (Throwable t) { return 0; }
  }

  private void carregarJogo() {
    String html = null;
    try {
      java.io.File f = new java.io.File(getFilesDir(), "jogo-remoto.html");
      if (f.exists() && versaoBaixada() > versaoEmbutida()) {
        try (InputStream in = new java.io.FileInputStream(f)) {
          html = new String(lerTudo(in, MAX_HTML), StandardCharsets.UTF_8);
        }
      }
    } catch (Throwable ignored) { html = null; }
    if (html == null) html = lerAsset("jogo.html", null);
    if (html == null) throw new IllegalStateException("Jogo ausente no pacote.");
    jogo.loadDataWithBaseURL(BASE, html, "text/html", "UTF-8", null);
  }

  private byte[] baixar(String url, int limite) throws IOException {
    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
    c.setConnectTimeout(7000);
    c.setReadTimeout(15000);
    c.setUseCaches(false);
    c.setRequestProperty("Cache-Control", "no-cache");
    try {
      if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
      try (InputStream in = c.getInputStream()) { return lerTudo(in, limite); }
    } finally { c.disconnect(); }
  }

  private static String sha256(byte[] dados) throws Exception {
    byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(dados);
    StringBuilder sb = new StringBuilder();
    for (byte b : h) sb.append(String.format("%02x", b));
    return sb.toString();
  }

  private static String campo(String json, String nome) {
    java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"" + nome + "\"\\s*:\\s*\"?([A-Za-z0-9.]+)\"?").matcher(json);
    return m.find() ? m.group(1) : null;
  }

  private void verificarAtualizacao() {
    final String origem = lerAsset("update-url.txt", "");
    if (!origem.startsWith("https://")) return;
    final String raiz = origem.endsWith("/") ? origem : origem + "/";
    Thread t = new Thread(() -> {
      try {
        String info = new String(baixar(raiz + "versao.json?t=" + System.currentTimeMillis(), 4096), StandardCharsets.UTF_8);
        int remota = Integer.parseInt(campo(info, "versao"));
        String hash = campo(info, "sha256");
        int atual = Math.max(versaoEmbutida(), versaoBaixada());
        if (remota <= atual || hash == null) return;
        byte[] html = baixar(raiz + "jogo.html?v=" + remota, MAX_HTML);
        if (!sha256(html).equalsIgnoreCase(hash)) return;
        String texto = new String(html, StandardCharsets.UTF_8);
        if (!texto.contains("Palavra que Encaixa") || !texto.contains("const LEVELS=")) return;
        java.io.File tmp = new java.io.File(getFilesDir(), "jogo-remoto.tmp");
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(tmp)) { out.write(html); }
        java.io.File fim = new java.io.File(getFilesDir(), "jogo-remoto.html");
        if (fim.exists()) fim.delete();
        if (!tmp.renameTo(fim)) return;
        try (java.io.FileOutputStream out = new java.io.FileOutputStream(new java.io.File(getFilesDir(), "versao-remota.txt"))) {
          out.write(String.valueOf(remota).getBytes(StandardCharsets.UTF_8));
        }
        final int v = remota;
        WebView wv = jogo;
        if (wv != null) wv.post(() -> { if (jogo != null) jogo.evaluateJavascript("window.onUpdateReady&&window.onUpdateReady(" + v + ")", null); });
      } catch (Throwable ignored) {}
    }, "encaixe-update");
    t.setDaemon(true);
    t.start();
  }

  @Override protected void onResume() {
    super.onResume();
    try { startLan(); } catch (Throwable ignored) {}
  }

  @Override protected void onPause() {
    try { stopLan(); } catch (Throwable ignored) {}
    super.onPause();
  }

  private void startLan() {
    if (active) return;
    active = true;
    Thread rx = new Thread(() -> {
      try {
        DatagramSocket ds = new DatagramSocket(null);
        ds.setReuseAddress(true);
        ds.setBroadcast(true);
        ds.bind(new InetSocketAddress(PORT));
        socket = ds;
        byte[] buf = new byte[8192];
        while (active && !ds.isClosed()) {
          DatagramPacket pkt = new DatagramPacket(buf, buf.length);
          ds.receive(pkt);
          int len = pkt.getLength();
          if (len <= 10 || len > 7800) continue;
          String text = new String(pkt.getData(), pkt.getOffset(), len, StandardCharsets.UTF_8);
          if (!text.startsWith("{\"encaixe\":")) continue;
          InetAddress from = pkt.getAddress();
          if (from != null && !from.isLoopbackAddress() && !isOwnAddress(from)) {
            long now = System.currentTimeMillis();
            peers.put(from, now);
            if (text.contains("\"req\":1")) {
              Long prev = lastReply.get(from);
              if (prev == null || now - prev > 1400) {
                lastReply.put(from, now);
                String cur = latestPayload;
                if (cur != null && !cur.isEmpty()) sendUnicast(ds, cur, from);
              }
            }
            deliverToJs(text);
          }
        }
      } catch (Throwable ignored) {}
    }, "encaixe-rx");
    rx.setDaemon(true);
    rx.start();

    scheduler = Executors.newSingleThreadScheduledExecutor();
    scheduler.scheduleAtFixedRate(() -> {
      try {
        String msg = latestPayload;
        if (active && msg != null && !msg.isEmpty()) broadcastPacket(msg, false);
      } catch (Throwable ignored) {}
    }, 1500, 5000, TimeUnit.MILLISECONDS);
  }

  private void stopLan() {
    active = false;
    if (scheduler != null) {
      try { scheduler.shutdownNow(); } catch (Throwable ignored) {}
      scheduler = null;
    }
    DatagramSocket ds = socket;
    socket = null;
    if (ds != null) {
      try { ds.close(); } catch (Throwable ignored) {}
    }
  }

  private boolean isOwnAddress(InetAddress addr) {
    try {
      Enumeration<NetworkInterface> ifs = NetworkInterface.getNetworkInterfaces();
      while (ifs != null && ifs.hasMoreElements()) {
        NetworkInterface nif = ifs.nextElement();
        Enumeration<InetAddress> addrs = nif.getInetAddresses();
        while (addrs.hasMoreElements()) {
          if (addr.equals(addrs.nextElement())) return true;
        }
      }
    } catch (Throwable ignored) {}
    return false;
  }

  private void sendUnicast(DatagramSocket ds, String json, InetAddress target) {
    try {
      String clean = json.replace("\"req\":1", "\"req\":0");
      byte[] data = clean.getBytes(StandardCharsets.UTF_8);
      ds.send(new DatagramPacket(data, data.length, target, PORT));
    } catch (Throwable ignored) {}
  }

  private void broadcastPacket(String json, boolean req) {
    DatagramSocket ds = socket;
    if (ds == null || ds.isClosed()) return;
    try {
      String out = req ? json.replace("\"req\":0", "\"req\":1") : json;
      byte[] data = out.getBytes(StandardCharsets.UTF_8);
      Enumeration<NetworkInterface> ifs = NetworkInterface.getNetworkInterfaces();
      while (ifs != null && ifs.hasMoreElements()) {
        NetworkInterface nif = ifs.nextElement();
        if (!nif.isUp() || nif.isLoopback()) continue;
        for (InterfaceAddress ia : nif.getInterfaceAddresses()) {
          InetAddress bcast = ia.getBroadcast();
          if (bcast instanceof Inet4Address) {
            try { ds.send(new DatagramPacket(data, data.length, bcast, PORT)); } catch (Throwable ignored) {}
          }
        }
      }
      try {
        ds.send(new DatagramPacket(data, data.length, InetAddress.getByName("255.255.255.255"), PORT));
      } catch (Throwable ignored) {}
      long cutoff = System.currentTimeMillis() - 600000L;
      for (Map.Entry<InetAddress, Long> e : peers.entrySet()) {
        if (e.getValue() >= cutoff) {
          try { ds.send(new DatagramPacket(data, data.length, e.getKey(), PORT)); } catch (Throwable ignored) {}
        }
      }
    } catch (Throwable ignored) {}
  }

  private void deliverToJs(String json) {
    WebView wv = jogo;
    if (wv == null) return;
    StringBuilder sb = new StringBuilder(json.length() + 32);
    sb.append("window.onLanSync&&window.onLanSync(\"");
    for (int i = 0; i < json.length(); i++) {
      char c = json.charAt(i);
      if (c == '\\' || c == '"') sb.append('\\').append(c);
      else if (c == '\n') sb.append("\\n");
      else if (c == '\r') sb.append("\\r");
      else sb.append(c);
    }
    sb.append("\")");
    final String script = sb.toString();
    wv.post(() -> {
      if (jogo != null) jogo.evaluateJavascript(script, null);
    });
  }

  @Override public void onBackPressed() {
    if (jogo != null) {
      jogo.evaluateJavascript("Boolean(window.backInGame && window.backInGame())", value -> {
        if (!"true".equals(value)) finish();
      });
    } else {
      super.onBackPressed();
    }
  }

  @Override protected void onDestroy() {
    try { stopLan(); } catch (Throwable ignored) {}
    if (jogo != null) jogo.destroy();
    super.onDestroy();
  }
}
