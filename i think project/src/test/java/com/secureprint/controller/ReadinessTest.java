package com.secureprint.controller;

import org.junit.jupiter.api.Test;
import org.springframework.boot.availability.ApplicationAvailability;
import org.springframework.boot.availability.ReadinessState;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReadinessTest {
    @Test void waitsForStartupRunnersBeforeAdvertisingReadiness() {
        var db = mock(JdbcTemplate.class);
        var state = mock(ApplicationAvailability.class);
        var controller = new ReadinessController(db, state);
        when(state.getReadinessState()).thenReturn(ReadinessState.REFUSING_TRAFFIC, ReadinessState.ACCEPTING_TRAFFIC);
        assertEquals(503, assertThrows(ResponseStatusException.class, controller::ready).getStatusCode().value());
        verifyNoInteractions(db);
        controller.ready();
        verify(db).queryForObject("SELECT 1", Integer.class);
    }
}
