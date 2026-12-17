package com.sustainability.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoogleAuthRequest {

    private String idToken;
    private String accessToken;
    private Boolean acceptedTerms;
    private String accountType;
    private String organizationName;

    public GoogleAuthRequest(String idToken, String accessToken, Boolean acceptedTerms) {
        this.idToken = idToken;
        this.accessToken = accessToken;
        this.acceptedTerms = acceptedTerms;
    }
}
