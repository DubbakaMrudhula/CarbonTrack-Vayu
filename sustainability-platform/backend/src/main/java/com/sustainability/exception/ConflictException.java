package com.sustainability.exception;

import java.util.ArrayList;
import java.util.List;

public class ConflictException extends RuntimeException {

    private final List<ApiError.FieldErrorItem> fieldErrors;

    public ConflictException(String message) {
        super(message);
        this.fieldErrors = new ArrayList<>();
    }

    public ConflictException(String message, List<ApiError.FieldErrorItem> fieldErrors) {
        super(message);
        this.fieldErrors = fieldErrors != null ? fieldErrors : new ArrayList<>();
    }

    public List<ApiError.FieldErrorItem> getFieldErrors() {
        return fieldErrors;
    }
}

