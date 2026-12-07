# @JdbcTypeCode와 enum 매핑

`@JdbcTypeCode`는 Hibernate가 엔티티 필드를 DB에 읽고 쓸 때 사용할 JDBC 타입을 지정한다. Java 필드의 타입은 그대로 유지된다.

## Article.sourceType 예시

```java
@Enumerated(EnumType.STRING)
@JdbcTypeCode(SqlTypes.VARCHAR)
@Column(name = "source_type", length = 20, nullable = false)
private ArticleSourceType sourceType;
```

- `@Enumerated(EnumType.STRING)`은 enum 상수의 이름을 저장한다. 예를 들어 상수가 `BLOG`라면 저장값은 `'BLOG'`다.
- `@JdbcTypeCode(SqlTypes.VARCHAR)`는 Hibernate가 이 값을 `VARCHAR`로 매핑하도록 지정한다.
- `@Column`은 컬럼 이름과 길이, null 허용 여부를 지정한다.

MySQL에서 Hibernate 6.2부터는 문자열 enum에 기본적으로 MySQL의 `ENUM` 타입을 사용한다. `@JdbcTypeCode(SqlTypes.VARCHAR)`를 제거해도 저장에 사용하는 상수 이름은 같지만, Hibernate가 기대하는 컬럼 타입은 달라질 수 있다.

| 매핑 | Hibernate가 기대하는 컬럼 타입 예시 | 저장값 예시 |
| --- | --- | --- |
| `@Enumerated(EnumType.STRING)` | `ENUM('BLOG', 'NEWS')` | `'BLOG'` |
| `@Enumerated(EnumType.STRING)` + `@JdbcTypeCode(SqlTypes.VARCHAR)` | `VARCHAR(20)` | `'BLOG'` |

이 프로젝트의 `ddl-auto: validate`는 기존 컬럼을 변경하지 않는다. 실제 컬럼이 `VARCHAR(20)`인데 Hibernate가 `ENUM`을 기대하면 앱 시작 시 스키마 검증에 실패할 수 있다.

## VARCHAR와 MySQL ENUM 비교

| 타입 | 장점 | 단점 |
| --- | --- | --- |
| `VARCHAR(20)` | 길이와 기존 제약을 만족하는 새 상수를 추가할 때 컬럼 정의를 변경할 필요가 없다. | 별도 `CHECK` 제약이 없으면 직접 SQL로 잘못된 값을 저장할 수 있다. |
| MySQL `ENUM` | DB가 허용값을 관리하고 strict SQL 모드에서 잘못된 값을 거부한다. | 새 값을 추가하려면 컬럼 정의를 변경해야 한다. 정렬은 기본적으로 선언 순서를 따른다. |

예를 들어 `PODCAST`를 추가할 때 `VARCHAR(20)` 컬럼 정의는 유지할 수 있다. `ENUM`은 허용 목록에 새 값을 추가하는 마이그레이션이 필요하다. 상수 이름을 바꾸는 경우에는 두 방식 모두 기존 저장값을 함께 고려해야 한다.

## 참고 자료

- [Hibernate 6.2 마이그레이션 가이드 — enum 타입](https://docs.hibernate.org/orm/6.2/migration-guide/#datatype-for-enums)
- [MySQL 8.4 — ENUM 타입](https://dev.mysql.com/doc/refman/8.4/en/enum.html)
- https://medium.com/@132262b/spring-boot-3-hibernate-6-enum-%EB%AC%B8%EC%A0%9C-55bd3711a35d