package com.sustainability.user.entity;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;

import java.util.Locale;

/**
 * Normalizes role values stored in PostgreSQL so direct SQL updates in tools such as DBeaver
 * (including lowercase or padded values like 'admin') map safely to the Role enum.
 */
@Converter
public class RoleConverter implements AttributeConverter<Role, String> {

    @Override
    public String convertToDatabaseColumn(Role attribute) {
        return attribute != null ? attribute.name() : Role.USER.name();
    }

    @Override
    public Role convertToEntityAttribute(String dbData) {
        if (dbData == null || dbData.isBlank()) {
            return Role.USER;
        }
        return Role.valueOf(dbData.trim().toUpperCase(Locale.ROOT));
    }
}

