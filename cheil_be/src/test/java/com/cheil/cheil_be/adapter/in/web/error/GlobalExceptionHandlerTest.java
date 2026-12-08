package com.cheil.cheil_be.adapter.in.web.error;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Map;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.context.request.async.AsyncRequestNotUsableException;

import com.cheil.cheil_be.application.common.exception.ApplicationErrorType;
import com.cheil.cheil_be.application.common.exception.ApplicationException;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();

    @Test
    void doesNotWriteJsonAfterAsyncClientDisconnect() throws Exception {
        var mvc = MockMvcBuilders.standaloneSetup(new DisconnectedStreamController())
                .setControllerAdvice(handler)
                .build();

        mvc.perform(get("/disconnected-stream").accept(MediaType.TEXT_EVENT_STREAM))
                .andExpect(status().isOk())
                .andExpect(content().string(""));
    }

    @RestController
    static class DisconnectedStreamController {
        @GetMapping(value = "/disconnected-stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
        void stream(HttpServletResponse response) throws java.io.IOException {
            response.setContentType(MediaType.TEXT_EVENT_STREAM_VALUE);
            response.flushBuffer();
            throw new AsyncRequestNotUsableException("Client disconnected");
        }
    }

    @Test
    void mapsCommonApplicationErrorsToHttpStatuses() {
        HttpServletRequest request = mock(HttpServletRequest.class);
        when(request.getRequestURI()).thenReturn("/test");

        Map<ApplicationErrorType, HttpStatus> expectedStatuses = Map.of(
                ApplicationErrorType.BAD_REQUEST, HttpStatus.BAD_REQUEST,
                ApplicationErrorType.UNAUTHORIZED, HttpStatus.UNAUTHORIZED,
                ApplicationErrorType.FORBIDDEN, HttpStatus.FORBIDDEN,
                ApplicationErrorType.CONFLICT, HttpStatus.CONFLICT,
                ApplicationErrorType.NOT_FOUND, HttpStatus.NOT_FOUND
        );

        expectedStatuses.forEach((errorType, expectedStatus) -> {
            var response = handler.handleApplicationException(
                    new ApplicationException(errorType, "message"),
                    request
            );

            assertThat(response.getStatusCode()).isEqualTo(expectedStatus);
            assertThat(response.getBody()).isNotNull();
            assertThat(response.getBody().message()).isEqualTo("message");
            assertThat(response.getBody().path()).isEqualTo("/test");
        });
    }
}
