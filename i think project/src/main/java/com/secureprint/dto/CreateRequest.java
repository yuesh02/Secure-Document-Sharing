package com.secureprint.dto;
import com.secureprint.entity.RequestType;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
public record CreateRequest(@NotBlank @jakarta.validation.constraints.Size(max=256) String token, @NotNull RequestType type, @jakarta.validation.constraints.Min(1) @jakarta.validation.constraints.Max(999) Integer copies, @NotNull java.util.UUID device, @jakarta.validation.constraints.Pattern(regexp=com.secureprint.agent.PrintSettings.FORMAT) String settings) {}
