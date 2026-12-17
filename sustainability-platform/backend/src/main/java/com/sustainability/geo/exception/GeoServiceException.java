package com.sustainability.geo.exception;

import org.springframework.http.HttpStatus;

public class GeoServiceException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public GeoServiceException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }
}
