package com.carevoyage.support;

import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

import java.lang.reflect.RecordComponent;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The types of the website are generated from the Java records. A field that can be empty has to be marked @Nullable there.
 * Otherwise the website breaks for exactly those people whose data is incomplete. This looks at every answer in every test.
 */
@RestControllerAdvice
public class Contract implements ResponseBodyAdvice<Object> {
    /** Boxed numbers count as "can be empty" without a mark. */
    private static final Set<Class<?>> BOXED = Set.of(Integer.class, Long.class, Double.class, Boolean.class);
    private static final Set<String> BROKEN = ConcurrentHashMap.newKeySet();

    static Set<String> broken() {
        Set<String> found = new TreeSet<>(BROKEN);
        BROKEN.clear();
        return found;
    }

    @Override
    public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converter) {
        return true;
    }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType type, Class<? extends HttpMessageConverter<?>> converter, ServerHttpRequest request, ServerHttpResponse response) {
        look(body);
        return body;
    }

    private static void look(Object value) {
        if (value instanceof Collection<?> many) {
            many.forEach(Contract::look);
        } else if (value instanceof Map<?, ?> map) {
            map.values().forEach(Contract::look);
        } else if (value instanceof Record) {
            for (RecordComponent part : value.getClass().getRecordComponents()) {
                Object content = read(value, part);
                if (content == null && !BOXED.contains(part.getType()) && !part.getAnnotatedType().isAnnotationPresent(Nullable.class)) {
                    BROKEN.add(value.getClass().getSimpleName() + "." + part.getName());
                }
                look(content);
            }
        }
    }

    private static Object read(Object value, RecordComponent part) {
        try {
            part.getAccessor().setAccessible(true);
            return part.getAccessor().invoke(value);
        } catch (ReflectiveOperationException e) {
            throw new IllegalStateException(e);
        }
    }
}
