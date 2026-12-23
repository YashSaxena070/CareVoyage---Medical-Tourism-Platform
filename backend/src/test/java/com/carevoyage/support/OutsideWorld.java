package com.carevoyage.support;

import com.sun.net.httpserver.HttpServer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.ByteArrayOutputStream;
import java.io.DataInputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.Function;

/** Small stand-ins for the companies the platform talks to: an HTTP server and a virus scanner. They record what they receive. */
public final class OutsideWorld {
    public record Call(String method, String path, Map<String, List<String>> headers, byte[] body) {
        public String header(String name) {
            return headers.entrySet().stream().filter(h -> h.getKey().equalsIgnoreCase(name)).map(h -> h.getValue().getFirst()).findFirst().orElse(null);
        }

        public String text() {
            return new String(body, StandardCharsets.UTF_8);
        }

        public JsonNode json() {
            return JsonMapper.builder().build().readTree(body);
        }
    }

    public record Answer(int status, String json) {
    }

    private final List<Call> calls = new CopyOnWriteArrayList<>();
    private final Map<String, Function<Call, Answer>> answers = new ConcurrentHashMap<>();
    private final HttpServer http;
    private final ServerSocket scanner;
    private volatile boolean scannerWorks = true;

    private OutsideWorld() throws IOException {
        http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        http.createContext("/", exchange -> {
            Call call = new Call(exchange.getRequestMethod(), exchange.getRequestURI().getPath(), Map.copyOf(exchange.getRequestHeaders()), exchange.getRequestBody().readAllBytes());
            calls.add(call);
            Answer answer = answers.entrySet().stream().filter(a -> call.path().startsWith(a.getKey())).max(Comparator.comparingInt(a -> a.getKey().length()))
                    .map(a -> a.getValue().apply(call)).orElse(new Answer(404, "{}"));
            byte[] body = answer.json().getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(answer.status(), body.length);
            exchange.getResponseBody().write(body);
            exchange.close();
        });
        http.start();
        scanner = new ServerSocket(0, 20, InetAddress.getLoopbackAddress());
        Thread.ofVirtual().start(this::scan);
    }

    public static OutsideWorld start() {
        try {
            return new OutsideWorld();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public String url() {
        return "http://127.0.0.1:" + http.getAddress().getPort();
    }

    public int scannerPort() {
        return scanner.getLocalPort();
    }

    public void scannerWorks(boolean works) {
        scannerWorks = works;
    }

    /** The answer to every path that starts like this. The longest match wins. */
    public void answer(String path, int status, String json) {
        answers.put(path, call -> new Answer(status, json));
    }

    public void answer(String path, Function<Call, Answer> answer) {
        answers.put(path, answer);
    }

    public List<Call> calls(String path) {
        return calls.stream().filter(c -> c.path().startsWith(path)).toList();
    }

    private void scan() {
        while (!scanner.isClosed()) {
            try (Socket client = scanner.accept()) {
                DataInputStream in = new DataInputStream(client.getInputStream());
                in.readNBytes("zINSTREAM\0".length());
                ByteArrayOutputStream file = new ByteArrayOutputStream();
                for (int length = in.readInt(); length > 0; length = in.readInt()) {
                    file.write(in.readNBytes(length));
                }
                String reply = !scannerWorks ? "INSTREAM size limit exceeded. ERROR" : file.toString(StandardCharsets.ISO_8859_1).contains("EICAR") ? "stream: Eicar-Test-Signature FOUND" : "stream: OK";
                client.getOutputStream().write((reply + "\0").getBytes(StandardCharsets.US_ASCII));
            } catch (IOException e) {
                // The next upload opens a new connection
            }
        }
    }
}
