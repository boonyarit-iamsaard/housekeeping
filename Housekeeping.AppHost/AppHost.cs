var builder = DistributedApplication.CreateBuilder(args);

// Aspire picks the PostgreSQL version. Check for a major version change when upgrading Aspire.
var postgres = builder.AddPostgres("postgres").WithDataVolume();

var db = postgres.AddDatabase("housekeepingdb");

var api = builder
    .AddDotnetProject("api", "../Housekeeping.Api/Housekeeping.Api.csproj")
    .WithReference(db)
    .WaitFor(db)
    .WithHttpHealthCheck("/health");

builder
    .AddViteApp("web", "../Housekeeping.Web")
    .WithPnpm()
    .WithReference(api)
    .WaitFor(api)
    .WithExternalHttpEndpoints();

await builder.Build().RunAsync();
