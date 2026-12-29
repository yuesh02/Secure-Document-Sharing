package com.secureprint.service;

import com.secureprint.exception.PolicyViolationException;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class OwnerCountTest {
    @Test void ownerControlsCopies() {
        assertEquals(3, RequestService.ownerCount(3, Optional.empty(), null));
        assertEquals(2, RequestService.ownerCount(3, Optional.of(2), null));
        assertThrows(PolicyViolationException.class, () -> RequestService.ownerCount(3, Optional.empty(), 1));
        assertThrows(PolicyViolationException.class, () -> RequestService.ownerCount(3, Optional.of(2), 3));
        assertThrows(PolicyViolationException.class, () -> RequestService.ownerCount(1, Optional.of(2), null));
        assertThrows(PolicyViolationException.class, () -> RequestService.ownerCount(0, Optional.empty(), null));
    }
}
