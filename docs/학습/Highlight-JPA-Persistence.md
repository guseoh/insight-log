# Highlight 저장 흐름과 낙관적 락

## 현재 설계

[`Highlight`](../../backend/src/main/java/com/insightlog/domain/highlight/entity/Highlight.java)는 DB가 생성하는 ID를 사용하고, 첫 버전을 `1L`로 설정한다. 소스 주석에 따르면 이 초기값은 DB의 `CHECK (version >= 1)` 제약과 첫 버전이 1인 API 계약을 맞추기 위한 것이다.

```java
@Id
@GeneratedValue(strategy = GenerationType.IDENTITY)
private Long id;

@Version
private Long version = 1L;

@Override
@Transient
public boolean isNew() {
    return id == null;
}
```

## persist와 merge

| 메서드 | 동작 | Highlight 예시 |
| --- | --- | --- |
| `persist(entity)` | 전달한 새 객체 자체를 영속성 컨텍스트에 등록한다. INSERT 시점은 ID 생성 방식과 실행 상황에 따라 달라질 수 있다. | ID가 없는 새 하이라이트를 초기 버전 1로 저장한다. |
| `merge(entity)` | 전달한 객체의 상태를 관리 상태인 인스턴스에 복사하고 그 인스턴스를 반환한다. 새 객체를 병합하는 경우에는 INSERT가 수행될 수도 있다. | 분리 상태의 하이라이트를 병합했다면 이후에는 반환된 관리 객체를 사용한다. |

트랜잭션 안에서 이미 조회해 관리 중인 `Highlight`에 `updateMemo()`를 호출하면, 변경 감지로 UPDATE가 반영된다. 이 경로에서 다시 `save()`를 호출할 필요는 없다.

## save와 Persistable.isNew

Spring Data JPA의 `save()`는 신규 객체에 `persist()`를 호출하고 그 객체를 반환한다. 기존 객체로 판별하면 `merge()`의 반환값을 반환한다.

1. 기본 판별은 nullable 타입의 `@Version`을 먼저 확인한다. 해당 버전 필드가 없을 때 ID를 확인한다.
2. `Highlight`는 생성 직후 ID가 없지만 `Long version`이 이미 `1L`이다. 기본 판별을 사용하면 `merge()` 경로에 들어간다.
3. `Persistable<Long>`을 구현하면 Spring Data JPA가 판별을 `isNew()`에 맡긴다. 여기서 `Long`은 ID 타입이다. DB 생성 ID를 사용하므로 `id == null`인 새 하이라이트는 `persist()`로 저장된다.

이 판별은 저장 메서드를 선택하는 데 쓰인다. DB에 해당 ID의 행이 실제로 존재하는지는 조회하지 않는다. 애플리케이션이 ID를 미리 할당하는 방식으로 바뀌면 이 판별 조건도 재검토해야 한다.

## 낙관적 락

`@Version`은 읽은 이후 다른 트랜잭션이 같은 행을 수정했는지 검사한다. 예를 들어 A와 B가 모두 버전 1을 읽고 메모를 수정하면 다음과 같이 동작한다.

1. A의 UPDATE는 ID와 기존 버전 1이 일치하는 행을 수정하고 버전을 2로 올린다.
2. B의 UPDATE는 같은 행에서 버전 1을 찾지 못한다. Hibernate가 충돌을 감지해 낙관적 락 예외를 발생시킨다.

충돌은 일반적으로 flush 또는 커밋 과정에서 드러난다. 또한 사용자가 화면을 연 뒤 다른 사용자가 먼저 변경한 상황까지 감지하려면, API가 클라이언트가 읽은 버전을 받아 현재 버전과 비교하는 계약이 필요하다. `Persistable`은 저장 경로를 선택하고, `@Version`은 충돌 감지를 담당한다.

## 설계 대안과 결정

| 방식 | 적용 조건과 비용 |
| --- | --- |
| **현재 방식: 버전 1 + `Persistable`** | 버전 1 계약을 유지하면서 일반 Repository의 `save()`를 사용한다. ID가 DB에서 생성된다는 전제에 의존한다. |
| **버전 0부터 시작하도록 계약 변경** | 버전을 `null`로 생성해 기본 신규 판별과 Hibernate 초기값을 사용한다. DB 제약과 API 초기 버전 계약을 함께 바꿔야 한다. |
| **생성 경로에서 `EntityManager.persist()` 직접 호출** | 버전 1을 유지하면서 생성 경로를 명시할 수 있다. 별도 저장 메서드가 필요하고 호출자가 새 객체에 그 경로를 사용해야 한다. |

**결정:** 첫 버전 1과 DB 생성 ID를 유지하는 동안 현재의 `Persistable.isNew()` 방식을 사용한다. 메모 수정은 트랜잭션에서 조회한 엔티티의 변경 감지와 `@Version`으로 처리한다.

참고: [Spring Data JPA — Persisting Entities](https://docs.spring.io/spring-data/jpa/reference/jpa/entity-persistence.html)
