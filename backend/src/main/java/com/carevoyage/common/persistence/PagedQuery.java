package com.carevoyage.common.persistence;

import com.carevoyage.common.web.PageResponse;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

import java.util.List;

/** Runs a filtered list query together with its total. */
@Component
@RequiredArgsConstructor
public class PagedQuery {
    private final JdbcClient jdbc;

    public <T> PageResponse<T> run(String select, String from, SqlFilter filter, String orderBy, int page, int size, RowMapper<T> mapper) {
        Pageable request = PageResponse.request(page, size, Sort.unsorted());
        long total = jdbc.sql("SELECT count(*) " + from + filter.where()).params(filter.params()).query(Long.class).single();
        List<T> items = total == 0 ? List.of() : jdbc.sql(select + " " + from + filter.where() + " ORDER BY " + orderBy + " LIMIT :limit OFFSET :offset")
                .params(filter.params()).param("limit", request.getPageSize()).param("offset", request.getOffset()).query(mapper).list();
        return PageResponse.of(items, request.getPageNumber(), request.getPageSize(), total);
    }
}
