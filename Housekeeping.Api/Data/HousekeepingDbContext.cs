using Microsoft.EntityFrameworkCore;

namespace Housekeeping.Api.Data;

public class HousekeepingDbContext(DbContextOptions<HousekeepingDbContext> options)
    : DbContext(options) { }
