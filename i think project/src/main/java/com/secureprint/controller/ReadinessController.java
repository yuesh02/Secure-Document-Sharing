package com.secureprint.controller;

import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ReadinessController {
    private final JdbcTemplate database;

    private final ApplicationAvailability availability;

    public ReadinessController(JdbcTemplate database, ApplicationAvailability availability) {
        this.availability = availability;
        this.database = database;
    }

    @GetMapping("/ready")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ready() {
        if (availability.getReadinessState() != ReadinessState.ACCEPTING_TRAFFIC)
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE);
        database.queryForObject("SELECT 1", Integer.class);
    }
}
