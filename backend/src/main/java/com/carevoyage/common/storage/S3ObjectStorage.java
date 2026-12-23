package com.carevoyage.common.storage;

import com.carevoyage.common.error.ApiException;
import com.carevoyage.config.CareVoyageProperties;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ContentDisposition;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.AwsCredentialsProvider;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.model.NoSuchKeyException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.ServerSideEncryption;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/** Private S3-compatible bucket with server-side encryption and presigned downloads. */
@Component
@ConditionalOnProperty(name = "carevoyage.storage.provider", havingValue = "s3")
public class S3ObjectStorage implements ObjectStorage {
    private final CareVoyageProperties.Storage config;
    private final S3Client client;
    private final S3Presigner presigner;

    public S3ObjectStorage(CareVoyageProperties properties) {
        this.config = properties.storage();
        AwsCredentialsProvider credentials = StringUtils.hasText(config.accessKey())
                ? StaticCredentialsProvider.create(AwsBasicCredentials.create(config.accessKey(), config.secretKey()))
                : DefaultCredentialsProvider.builder().build();
        // The files are small and in memory, so they are sent in one piece, which every S3-compatible storage understands
        S3Configuration s3 = S3Configuration.builder().pathStyleAccessEnabled(config.pathStyle()).chunkedEncodingEnabled(false).build();
        S3ClientBuilder builder = S3Client.builder().region(Region.of(config.region())).credentialsProvider(credentials)
                .serviceConfiguration(s3).httpClient(UrlConnectionHttpClient.create());
        S3Presigner.Builder signer = S3Presigner.builder().region(Region.of(config.region())).credentialsProvider(credentials)
                .serviceConfiguration(s3);
        if (StringUtils.hasText(config.endpoint())) {
            builder.endpointOverride(URI.create(config.endpoint())).requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                    .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED);
            signer.endpointOverride(URI.create(StringUtils.hasText(config.publicEndpoint()) ? config.publicEndpoint() : config.endpoint()));
        }
        this.client = builder.build();
        this.presigner = signer.build();
    }

    @Override
    public void put(String key, byte[] content, String contentType) {
        PutObjectRequest.Builder request = PutObjectRequest.builder().bucket(config.bucket()).key(key).contentType(contentType);
        if (StringUtils.hasText(config.kmsKeyId())) {
            request.serverSideEncryption(ServerSideEncryption.AWS_KMS).ssekmsKeyId(config.kmsKeyId());
        } else if (config.encrypt()) {
            request.serverSideEncryption(ServerSideEncryption.AES256);
        }
        client.putObject(request.build(), RequestBody.fromBytes(content));
    }

    @Override
    public byte[] get(String key) {
        try {
            return client.getObjectAsBytes(r -> r.bucket(config.bucket()).key(key)).asByteArray();
        } catch (NoSuchKeyException e) {
            throw ApiException.notFound("The stored file");
        }
    }

    @Override
    public void delete(String key) {
        client.deleteObject(r -> r.bucket(config.bucket()).key(key));
    }

    @Override
    public String signedUrl(String key, String filename, String contentType, Duration ttl) {
        String disposition = ContentDisposition.inline().filename(filename, StandardCharsets.UTF_8).build().toString();
        return presigner.presignGetObject(p -> p.signatureDuration(ttl).getObjectRequest(g -> g.bucket(config.bucket()).key(key)
                .responseContentType(contentType).responseContentDisposition(disposition)
                .responseCacheControl("no-store"))).url().toString();
    }

    @Override
    public String name() {
        return "S3 private bucket";
    }
}
