package com.secureprint.dto;
import jakarta.validation.constraints.*;
public record LoginRequest(@NotBlank @Email String email, @NotBlank String password, @Size(max=6) String code) {
    public LoginRequest(String email,String password){this(email,password,null);}
}
