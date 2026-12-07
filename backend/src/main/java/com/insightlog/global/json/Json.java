package com.insightlog.global.json;

import com.fasterxml.jackson.annotation.JacksonAnnotationsInside;
import com.fasterxml.jackson.databind.annotation.JsonSerialize;
import com.fasterxml.jackson.databind.ser.std.ToStringSerializer;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target({ElementType.FIELD, ElementType.METHOD, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
@JacksonAnnotationsInside
@JsonSerialize(using = ToStringSerializer.class)
public @interface Json {
}

/*
    문자열 직렬화는 Java에서 Long으로 다루는 ID를 JSON 응답에서 "123"처럼 문자열로 내보내는 것
    Long id: {"id":9007199254740993}
    @Json Long id: {"id":"9007199254740993"}
 */