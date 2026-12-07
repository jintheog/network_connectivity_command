FROM eclipse-temurin:21-jdk AS build
WORKDIR /app
COPY build.gradle settings.gradle gradle.properties gradlew ./
COPY gradle/ ./gradle/
COPY src/main/ ./src/main/
RUN sed -i 's/\r$//' gradlew && bash ./gradlew --no-daemon bootJar

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/build/libs/learning.jar ./learning.jar
ENV SERVER_ADDRESS=0.0.0.0
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "learning.jar"]
