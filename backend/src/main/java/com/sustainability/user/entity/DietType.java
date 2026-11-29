package com.sustainability.user.entity;

public enum DietType {
    VEGETARIAN,
    VEGAN,
    EGGETARIAN,
    JAIN,
    PESCATARIAN,
    NON_VEGETARIAN,
    NO_PREFERENCE;

    public static boolean isValid(String value) {
        if (value == null) {
            return false;
        }
        for (DietType type : values()) {
            if (type.name().equalsIgnoreCase(value.trim())) {
                return true;
            }
        }
        return false;
    }
}

