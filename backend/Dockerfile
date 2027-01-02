# syntax=docker/dockerfile:1

FROM eclipse-temurin:21-jdk-noble AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN sh ./mvnw -B -ntp -q dependency:go-offline
COPY src src
# The tests run before the image is built, see .github/workflows/ci.yml
RUN sh ./mvnw -B -ntp -q package -DskipTests \
 && java -Djarmode=tools -jar target/carevoyage-backend.jar extract --layers --destination /layers

FROM eclipse-temurin:21-jre-noble
RUN useradd --system --uid 10001 --no-create-home --shell /usr/sbin/nologin carevoyage
WORKDIR /app
# From rarely to often changed, so that an update only transfers the last layer
COPY --from=build /layers/dependencies/ ./
COPY --from=build /layers/spring-boot-loader/ ./
COPY --from=build /layers/snapshot-dependencies/ ./
COPY --from=build /layers/application/ ./
# Only used by compose.demo.yaml, which mounts a volume here. Production stores files in S3
RUN install -d -o carevoyage -g carevoyage -m 700 /storage
USER 10001
# 8080 is the API. 8081 (health and metrics) must stay inside the private network.
EXPOSE 8080 8081
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=4 \
  CMD ["curl", "-fsS", "-o", "/dev/null", "http://127.0.0.1:8081/actuator/health/readiness"]
# More options can be added with the environment variable JDK_JAVA_OPTIONS
ENTRYPOINT ["java", "-XX:+UseG1GC", "-XX:MaxRAMPercentage=70", "-XX:+ExitOnOutOfMemoryError", "-Duser.timezone=UTC", "-Djava.security.egd=file:/dev/urandom", "-jar", "carevoyage-backend.jar"]
